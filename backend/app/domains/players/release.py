"""Release a player (irreversible, no compensation) and the public club directory.

Release rules (contract section 6): the player must be owned by the caller, not listed, not in an
open trade, not nontradable academy cover; the remaining squad (excluding all live listings) must
stay 16+ with a valid XI. The saved lineup is rebuilt and the roster version bumped."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources
from app.domains.market.feeder import scout_only
from app.domains.market.settlement import _recompute_lineup
from app.domains.players.starter import roster_legal_without


def release_player(conn: Connection, club_id: UUID, player_id: UUID) -> dict[str, Any]:
    lock_resources(conn, [("club", str(club_id)), ("player", str(player_id))])
    p = conn.execute(text("select nontradable from players where id=:p and club_id=:c and "
                          "status='owned'"), {"p": player_id, "c": club_id}).one_or_none()
    if p is None:
        raise ApiError(404, Reason.NOT_FOUND, "Player not found in your squad.")
    if p.nontradable:
        raise ApiError(409, Reason.STARTER_LOCK, "Academy cover players cannot be released.")
    if conn.execute(text("select 1 from auctions where player_id=:p and status in ('open','pending')"),
                    {"p": player_id}).first():
        raise ApiError(409, Reason.ALREADY_LISTED, "This player is listed. Wait for the sale to end.")
    if conn.execute(text("select 1 from trade_items where player_id=:p and open"),
                    {"p": player_id}).first():
        raise ApiError(409, Reason.ALREADY_LISTED, "This player is in an open trade offer.")
    live = {str(r.player_id) for r in conn.execute(text(
        "select player_id from auctions where seller_club_id=:c and status in ('open','pending')"),
        {"c": club_id})}
    if not roster_legal_without(conn, club_id, live | {str(player_id)}):
        raise ApiError(409, Reason.ROSTER_INVALID,
                       "Releasing this player would leave your squad too small or unbalanced.")
    # Scout-only mode (flag `scouting` on): a released player leaves the game instead of joining the
    # "New talent" pool the auction feeder re-lists.
    to = "released" if scout_only(conn) else "system_pool"
    conn.execute(text("update players set status=:s, club_id=null, version=version+1, "
                      "updated_at=now() where id=:p"), {"p": player_id, "s": to})
    conn.execute(text("insert into player_history (player_id,club_id,from_status,to_status,reason,from_club_id) "
                      "values (:p,:c,'owned',:s,'release',:c)"), {"p": player_id, "c": club_id, "s": to})
    conn.execute(text("delete from lineup_members where club_id=:c and player_id=:p"),
                 {"c": club_id, "p": player_id})
    _recompute_lineup(conn, club_id)
    ver = conn.execute(text("update clubs set roster_version=roster_version+1 where id=:c "
                            "returning roster_version"), {"c": club_id}).scalar_one()
    return {"player_id": player_id, "roster_version": ver}


def release_squad(conn: Connection, club_id: UUID) -> int:
    """Every owned player of a club back to the pool at once, for a guest club being released. The per-player
    roster rules do not apply: the club is being closed, not trimmed. The caller holds the club lock and has
    already made sure nothing is listed or in an open trade. History rows use the normal 'release' reason."""
    ids = [r.id for r in conn.execute(text(
        "update players set status='system_pool', club_id=null, nontradable=false, starter_lock_until=null, "
        "version=version+1, updated_at=now() where club_id=:c and status='owned' returning id"), {"c": club_id})]
    if ids:
        conn.execute(text(
            "insert into player_history (player_id,club_id,from_status,to_status,reason,from_club_id) "
            "select p, :c, 'owned', 'system_pool', 'release', :c from unnest(cast(:i as uuid[])) as p "
            "order by p"), {"c": club_id, "i": ids})
    conn.execute(text("delete from lineup_members where club_id=:c"), {"c": club_id})
    conn.execute(text("update clubs set roster_version=roster_version+1 where id=:c"), {"c": club_id})
    return len(ids)


def search_clubs(conn: Connection, me: UUID, query: str, limit: int = 20) -> list[dict[str, Any]]:
    q = query.strip().lower()
    if len(q) < 2:
        raise ApiError(422, Reason.INVALID, "Type at least 2 characters.")
    esc = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    rows = conn.execute(text(
        "select id, name, city from clubs where id<>:me and not is_platform and released_at is null and name_normalized like :p escape '\\' "
        "order by name_normalized limit :n"), {"me": me, "p": f"{esc}%", "n": limit}).all()
    return [{"id": r.id, "name": r.name, "city": r.city} for r in rows]
