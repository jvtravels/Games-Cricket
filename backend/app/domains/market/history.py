"""Public transfer history of one player (MK-07): who held them and the price paid at auction.

Read-only. Shows club names and auction final prices only. Trade top-ups, bids, bidders, maxima,
release refunds and any private attribute stay hidden. Rows that only record internal upkeep
(yearly aging) are left out."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason

# Shown reason -> label. Anything else in player_history is internal bookkeeping.
EVENTS = {
    "system_mint": "Entered the player pool",
    "starter": "Founding squad",
    "auction": "Signed at auction",
    "trade": "Traded",
    "scout_sign": "Signed from scouting",
    "academy_cover": "Academy call-up",
    "release": "Released to the pool",
    "age_retirement": "Retired",
    "pool_trim": "Left the pool unsigned",
}
MAX_ROWS = 50


def player_history(conn: Connection, player_id: UUID) -> dict[str, Any]:
    p = conn.execute(text("select id, name from players where id=:p"), {"p": player_id}).first()
    if p is None:
        raise ApiError(404, Reason.NOT_FOUND, "Player not found.")
    # An auction sale's price is the sold auction whose settlement wrote this row (same transaction,
    # so its updated_at equals the row's effective_at; the 1s slack only covers clock rounding).
    rows = conn.execute(text(
        "select ph.reason, ph.effective_at, c.name as club_name, "
        "(select a.current_price_lakh from auctions a where ph.reason='auction' and a.player_id=ph.player_id "
        " and a.status='sold' and a.updated_at <= ph.effective_at + interval '1 second' "
        " order by a.updated_at desc limit 1) as price_lakh "
        "from player_history ph left join clubs c on c.id=ph.club_id "
        "where ph.player_id=:p and ph.reason = any(:r) order by ph.id desc limit :n"),
        {"p": player_id, "r": list(EVENTS), "n": MAX_ROWS}).mappings().all()
    return {"player_id": p.id, "name": p.name, "events": [
        {"kind": r["reason"], "label": EVENTS[r["reason"]], "at": r["effective_at"],
         "club_name": r["club_name"], "price_lakh": r["price_lakh"]} for r in rows]}
