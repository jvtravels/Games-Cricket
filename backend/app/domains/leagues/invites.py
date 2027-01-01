"""Addressed league invitations (behind the friends flag). A member of a recruiting season may invite
an accepted friend; only the invitee can answer. Accepting goes through the normal join checks
(capacity, live-season cap, status), so an invite grants access to a private season and nothing more."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources
from app.domains.friends.service import _require, _row
from app.domains.leagues import service as lg
from app.workers.queue import outbox_add

MAX_PENDING_PER_SEASON = 24


def send(conn: Connection, club: UUID, season_id: UUID, to: UUID) -> dict[str, Any]:
    _require(conn)
    if to == club:
        raise ApiError(422, Reason.INVALID, "You can't invite your own club.")
    if not conn.execute(text("select 1 from season_members where season_id=:s and club_id=:c"),
                        {"s": season_id, "c": club}).first():
        raise ApiError(404, Reason.NOT_FOUND, "Season not found.")
    f = _row(conn, club, to)
    if f is None or f.status != "accepted":
        raise ApiError(403, Reason.FORBIDDEN, "You can only invite clubs on your friends list.")
    lock_resources(conn, [("season", str(season_id))])
    if conn.execute(text("select status from seasons where id=:s"), {"s": season_id}).scalar_one() != "recruiting":
        raise ApiError(409, Reason.SEASON_CLOSED, "This season is no longer recruiting.")
    if conn.execute(text("select 1 from season_members where season_id=:s and club_id=:c"),
                    {"s": season_id, "c": to}).first():
        raise ApiError(409, Reason.ALREADY_MEMBER, "That club is already in this season.")
    n = conn.execute(text("select count(*) from league_invites where season_id=:s and status='pending'"),
                     {"s": season_id}).scalar_one()
    if n >= MAX_PENDING_PER_SEASON:
        raise ApiError(409, Reason.INVALID, "Too many invites are waiting for this season.")
    row = conn.execute(text(
        "insert into league_invites (season_id, from_club_id, to_club_id) values (:s,:f,:t) "
        "on conflict (season_id, to_club_id) do update set status='pending', from_club_id=excluded.from_club_id, "
        "created_at=now(), responded_at=null where league_invites.status='declined' returning id"),
        {"s": season_id, "f": club, "t": to}).scalar_one_or_none()
    if row is None:
        raise ApiError(409, Reason.ALREADY_MEMBER, "That club already has an invite to this season.")
    outbox_add(conn, topic=f"club:{to}", kind="league.invited", resource_id=str(row),
               payload={"season_id": str(season_id), "status": "pending"})
    return {"id": row, "status": "pending"}


_LIST = (
    "select i.id, i.season_id, i.created_at, l.name league_name, fc.name from_name, s.capacity, s.frequency, "
    "s.recruiting_deadline, l.visibility, "
    "(select count(*) from season_members m where m.season_id=s.id)::int members "
    "from league_invites i join seasons s on s.id=i.season_id join leagues l on l.id=s.league_id "
    "join clubs fc on fc.id=i.from_club_id "
    "where i.to_club_id=:c and i.status='pending' and s.status='recruiting' "
    "and not exists (select 1 from season_members m where m.season_id=s.id and m.club_id=:c)")


def pending_count(conn: Connection, club: UUID) -> int:
    on = conn.execute(text("select coalesce((select enabled from feature_flags where name='friends'), false)")
                      ).scalar_one()
    if not on:
        return 0
    return int(conn.execute(text(f"select count(*) from ({_LIST}) q"), {"c": club}).scalar_one())


def mine(conn: Connection, club: UUID) -> dict[str, Any]:
    _require(conn)
    rows = conn.execute(text(_LIST + " order by i.created_at desc limit 50"), {"c": club}).mappings().all()
    return {"items": [{
        "id": r["id"], "season_id": r["season_id"], "league_name": r["league_name"], "from_name": r["from_name"],
        "capacity": r["capacity"], "members": r["members"], "seats_left": max(0, r["capacity"] - r["members"]),
        "frequency": r["frequency"], "private": r["visibility"] == "private",
        "recruiting_deadline": r["recruiting_deadline"], "created_at": r["created_at"]} for r in rows]}


def _mine_pending(conn: Connection, club: UUID, invite: UUID) -> Any:
    r = conn.execute(text("select id, season_id from league_invites where id=:i and to_club_id=:c and "
                          "status='pending' for update"), {"i": invite, "c": club}).one_or_none()
    if r is None:
        raise ApiError(404, Reason.NOT_FOUND, "Invite not found.")
    return r


def accept(conn: Connection, club: UUID, invite: UUID) -> dict[str, Any]:
    _require(conn)
    r = _mine_pending(conn, club, invite)
    conn.execute(text("update league_invites set status='accepted', responded_at=now() where id=:i"), {"i": r.id})
    return lg._join(conn, club, r.season_id)


def decline(conn: Connection, club: UUID, invite: UUID) -> dict[str, Any]:
    _require(conn)
    r = _mine_pending(conn, club, invite)
    conn.execute(text("update league_invites set status='declined', responded_at=now() where id=:i"), {"i": r.id})
    return {"id": r.id, "status": "declined"}
