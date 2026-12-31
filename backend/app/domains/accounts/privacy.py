"""Data export and account deletion.

Deletion is two-step: the account is deactivated at once (status 'deleting': every token is refused),
then a worker anonymises it after a grace period. Competitive history (results, ledger, auctions) is
kept because other clubs' records depend on it, but it is detached from the person: the auth subject
is erased, the club is renamed, and stored request receipts are deleted.
"""
from datetime import timedelta
from typing import Any
from uuid import UUID

from fastapi.encoders import jsonable_encoder
from sqlalchemy import Connection, Engine, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources

GRACE = timedelta(days=14)


def _rows(conn: Connection, sql: str, /, **p: Any) -> list[dict[str, Any]]:
    return [dict(r._mapping) for r in conn.execute(text(sql), p)]


def export_data(c: Connection, account_id: UUID) -> dict[str, Any]:
    """Everything we hold about the caller. Never includes tokens, seeds or other clubs' private data."""
    acct = _rows(c, "select id, status, locale, timezone, policy_version, policy_accepted_at, created_at "
                    "from accounts where id=:a", a=account_id)[0]
    club = _rows(c, "select id, name, city, created_at from clubs where account_id=:a", a=account_id)
    out: dict[str, Any] = {"account": acct, "club": club[0] if club else None}
    if club:
        cid = club[0]["id"]
        out["players"] = _rows(c, "select id, name, role, age, rating, potential, status from players "
                                  "where club_id=:c order by name", c=cid)
        out["ledger"] = _rows(
            c, "select t.effective_at, t.currency, t.reason, t.ref, e.delta from journal_entries e "
               "join ledger_accounts a on a.id=e.account_id join journal_tx t on t.id=e.tx_id "
               "where a.club_id=:c order by e.id", c=cid)
        out["my_bids"] = _rows(c, "select auction_id, max_lakh, price_after_lakh, created_at from bid_history "
                                  "where bidder_club_id=:c order by id", c=cid)
        out["listings"] = _rows(c, "select id, player_id, reserve_lakh, status, created_at from auctions "
                                   "where seller_club_id=:c order by created_at", c=cid)
        out["trades"] = _rows(c, "select id, status, topup_lakh, fee_lakh, created_at from trade_offers "
                                 "where proposer_club_id=:c or recipient_club_id=:c order by created_at", c=cid)
        out["leagues"] = _rows(c, "select s.id as season_id, l.name as league_name, s.number, s.status "
                                  "from season_members m join seasons s on s.id=m.season_id "
                                  "join leagues l on l.id=s.league_id where m.club_id=:c", c=cid)
    return jsonable_encoder(out)  # type: ignore[no-any-return]


def blockers(c: Connection, club_id: UUID) -> list[str]:
    """Things that must finish first so no one else is left holding a half-done deal."""
    b: list[str] = []
    if c.execute(text("select 1 from auctions where seller_club_id=:c and status in ('open','pending') limit 1"),
                 {"c": club_id}).first():
        b.append("open_listing")
    if c.execute(text("select 1 from bid_maxima m join auctions a on a.id=m.auction_id "
                      "where m.bidder_club_id=:c and a.status in ('open','pending') limit 1"), {"c": club_id}).first():
        b.append("active_bid")
    if c.execute(text("select 1 from trade_offers where status='open' and (proposer_club_id=:c or "
                      "recipient_club_id=:c) limit 1"), {"c": club_id}).first():
        b.append("open_trade")
    if c.execute(text("select 1 from fixtures where status='live' and (home_club_id=:c or away_club_id=:c) "
                      "limit 1"), {"c": club_id}).first():
        b.append("live_match")
    if c.execute(text("select 1 from leagues l join seasons s on s.league_id=l.id where "
                      "l.commissioner_club_id=:c and s.status in ('recruiting','active','playoffs') limit 1"),
                 {"c": club_id}).first():
        b.append("commissioner_of_live_league")
    return b


def request_deletion(c: Connection, account_id: UUID, club_id: UUID | None) -> dict[str, Any]:
    if club_id is not None:
        lock_resources(c, [("club", str(club_id))])
        found = blockers(c, club_id)
        if found:
            raise ApiError(409, Reason.DELETE_BLOCKED, "Finish or cancel open deals before deleting.",
                           details={"blockers": found})
        # leaving a season that has not started frees the seat; started seasons keep the club (caretaker)
        c.execute(text("delete from season_members m using seasons s where m.club_id=:c and "
                       "s.id=m.season_id and s.status='recruiting'"), {"c": club_id})
    row = c.execute(text("update accounts set status='deleting', deletion_requested_at=now(), "
                         "deletion_purge_at=now()+:g, updated_at=now() where id=:a and status in "
                         "('onboarding','active') returning deletion_purge_at"),
                    {"a": account_id, "g": GRACE}).one_or_none()
    if row is None:
        raise ApiError(409, Reason.DELETE_BLOCKED, "Account cannot be deleted in its current state.")
    return {"status": "deleting", "purge_at": row.deletion_purge_at}


def purge_due(engine: Engine, limit: int = 20) -> int:
    """Anonymise accounts whose grace period has ended. Idempotent: only 'deleting' rows qualify."""
    n = 0
    with engine.begin() as c:
        ids = [r.id for r in c.execute(text(
            "select id from accounts where status='deleting' and deletion_purge_at <= now() "
            "order by deletion_purge_at limit :n for update skip locked"), {"n": limit})]
        for a in ids:
            club = c.execute(text("select id from clubs where account_id=:a"), {"a": a}).scalar()
            if club is not None:
                tag = str(club).replace("-", "")[:8]
                c.execute(text("update clubs set name=:n, name_normalized=:nn, name_skeleton=null, city='-', updated_at=now() "
                               "where id=:c"), {"n": f"Former club {tag}", "nn": f"formerclub{tag}", "c": club})
            c.execute(text("delete from request_receipts where principal=:a"), {"a": a})
            c.execute(text("update accounts set status='deleted', auth_subject=null, updated_at=now() "
                           "where id=:a"), {"a": a})
            n += 1
    return n
