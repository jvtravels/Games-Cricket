"""The club's own ledger as a readable list (CL-02, S76).

One row per journal transaction that touched this club's purse or Coins, with the net change to
what is available and to what is reserved. Read-only and scoped to the caller's club. Metadata is
never returned: it can name a counterparty or hold another club's figures. Only the club's own
deltas and a plain label are shown."""
import base64
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason

MAX_LIMIT = 50

# reason -> label; falls back to the source label, then to "Adjustment".
_REASON = {
    "auction escrow": "Bid reserved",
    "auction escrow top-up": "Bid raised",
    "outbid release": "Outbid, reserve returned",
    "auction cancelled: escrow released": "Auction cancelled, reserve returned",
    "auction sale": "Auction settled",
    "trade offer: top-up escrowed": "Trade top-up reserved",
    "trade settled": "Trade completed",
    "welcome": "Welcome funds",
    "cycle grant": "Club grant",
    "daily reward": "Daily reward",
    "scout signing": "Scout signing",
    "scout trip": "Scouting trip",
}
_SOURCE = {"trade": "Trade reserve returned", "shop": "Shop purchase", "season_reward": "League prize",
           "ad_reward": "Reward", "auction": "Auction", "scout": "Scouting", "purse_grant": "Club grant"}
# Only these sources link to something the club can open.
_LINKABLE = {"auction", "trade"}


def _cursor(at: datetime, tx: UUID) -> str:
    return base64.urlsafe_b64encode(f"{at.isoformat()}|{tx}".encode()).decode()


def _uncursor(c: str) -> tuple[datetime, UUID]:
    try:
        at, tx = base64.urlsafe_b64decode(c.encode()).decode().split("|")
        return datetime.fromisoformat(at), UUID(tx)
    except (ValueError, UnicodeDecodeError) as e:
        raise ApiError(422, Reason.INVALID, "That page link is not valid.") from e


def transactions(conn: Connection, club: UUID, currency: str | None, limit: int,
                 cursor: str | None) -> dict[str, Any]:
    if currency not in (None, "purse", "coins"):
        raise ApiError(422, Reason.INVALID, "Currency must be purse or coins.")
    limit = max(1, min(limit, MAX_LIMIT))
    args: dict[str, Any] = {"c": club, "n": limit + 1}
    where = ["la.club_id = :c"]
    if currency:
        where.append("t.currency = :cur")
        args["cur"] = currency
    if cursor:
        args["at"], args["tx"] = _uncursor(cursor)
        where.append("(t.effective_at, t.id) < (:at, :tx)")
    rows = conn.execute(text(
        "select t.id, t.effective_at, t.currency, t.source, t.reason, t.ref, "
        "sum(case when la.kind='available' then e.delta else 0 end) as available, "
        "sum(case when la.kind='escrow' then e.delta else 0 end) as reserved "
        "from journal_tx t join journal_entries e on e.tx_id=t.id "
        "join ledger_accounts la on la.id=e.account_id "
        f"where {' and '.join(where)} "
        "group by t.id order by t.effective_at desc, t.id desc limit :n"), args).mappings().all()
    more = len(rows) > limit
    rows = rows[:limit]
    items = [{
        "id": r["id"], "at": r["effective_at"], "currency": r["currency"], "source": r["source"],
        "label": _REASON.get(r["reason"]) or _SOURCE.get(r["source"]) or "Adjustment",
        "available_delta": int(r["available"]), "reserved_delta": int(r["reserved"]),
        "ref": r["ref"] if r["source"] in _LINKABLE else None,
    } for r in rows]
    nxt = _cursor(rows[-1]["effective_at"], rows[-1]["id"]) if more and rows else None
    return {"items": items, "next_cursor": nxt}
