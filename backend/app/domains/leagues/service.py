"""Leagues and seasons: create, discover, join (public or by invite), leave, rotate invite,
recruiting-phase edits, timeouts. Fixtures/schedule come in the next slice.

Locks: season first and alone, then the clubs involved. Capacity and the per-club live-season cap (settings.max_live_seasons)
are also enforced by a database trigger (see migration 0009) as a backstop.
Invite tokens are random, returned once, stored only as sha256; an unknown or expired token and a
private season the caller is not in are both a plain 404 (no enumeration)."""
import hashlib
import secrets
from typing import Any
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy import Connection, Engine, text

from app.config import settings
from app.core.errors import ApiError, Reason
from app.core.moderation import check_name
from app.db import lock_resources, run_in_transaction
from app.workers.queue import outbox_add

CAPACITIES = (4, 6, 8, 10)
FREQUENCIES = (1, 2, 3, 7)
INVITE_DAYS = 7
RECRUIT_DAYS = 7
START_DELAY_MIN = 10
LIVE = ("recruiting", "active", "playoffs")


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _validate(capacity: int, frequency: int, tz: str, start_minute: int) -> None:
    if capacity not in CAPACITIES:
        raise ApiError(422, Reason.INVALID, "A league has 4, 6, 8 or 10 managers.")
    if frequency not in FREQUENCIES:
        raise ApiError(422, Reason.INVALID, "Matches per week must be 1, 2, 3 or 7.")
    if not 0 <= start_minute <= 1439 or start_minute % 30:
        raise ApiError(422, Reason.INVALID, "Start time must be a 30-minute slot within a day.")
    try:
        ZoneInfo(tz)
    except (ZoneInfoNotFoundError, ValueError, OSError):
        raise ApiError(422, Reason.INVALID, "Unknown time zone.") from None


def _live_count(conn: Connection, club: UUID) -> int:
    return int(conn.execute(text(
        "select count(*) from season_members m join seasons s on s.id=m.season_id "
        "where m.club_id=:c and s.status in ('recruiting','active','playoffs')"), {"c": club}).scalar_one())


_SEL = ("select s.*, l.name as league_name, l.visibility, l.commissioner_club_id, "
        "c.name as commissioner_name, "
        "(select count(*) from season_members m where m.season_id=s.id) as member_count, "
        "exists(select 1 from season_members m where m.season_id=s.id and m.club_id=:me) as i_member "
        "from seasons s join leagues l on l.id=s.league_id join clubs c on c.id=l.commissioner_club_id")


def _view(row: Any, me: UUID, token: str | None = None) -> dict[str, Any]:
    mine = row["commissioner_club_id"] == me
    return {
        "id": row["id"], "league_id": row["league_id"], "league_name": row["league_name"],
        "number": row["number"], "status": row["status"], "visibility": row["visibility"],
        "capacity": row["capacity"], "frequency": row["frequency"], "timezone": row["timezone"],
        "start_minute": row["start_minute"], "member_count": row["member_count"],
        "seats_left": max(0, row["capacity"] - row["member_count"]),
        "commissioner_name": row["commissioner_name"], "i_am_member": row["i_member"],
        "i_am_commissioner": mine, "recruiting_deadline": row["recruiting_deadline"],
        "starts_at": row["starts_at"], "cancel_reason": row["cancel_reason"],
        "invite_expires_at": row["invite_expires_at"] if mine else None,
        "invite_token": token if mine else None,
    }


def _get(conn: Connection, me: UUID, season_id: UUID) -> Any:
    r = conn.execute(text(_SEL + " where s.id=:id"), {"me": me, "id": season_id}).mappings().one_or_none()
    if r is None or (r["visibility"] == "private" and not r["i_member"]):
        raise ApiError(404, Reason.NOT_FOUND, "Season not found.")
    return r


def get_season(conn: Connection, me: UUID, season_id: UUID) -> dict[str, Any]:
    return _view(_get(conn, me, season_id), me)


def _new_invite(conn: Connection, season_id: UUID) -> str:
    token = secrets.token_urlsafe(24)
    conn.execute(text("update seasons set invite_hash=:h, invite_expires_at=now() + "
                      "make_interval(days => :d), updated_at=now() where id=:s"),
                 {"h": _hash(token), "d": INVITE_DAYS, "s": season_id})
    return token


def create_league(conn: Connection, club: UUID, name: str, visibility: str, capacity: int,
                  frequency: int, tz: str, start_minute: int) -> dict[str, Any]:
    name = " ".join(name.split())
    if not 2 <= len(name) <= 40:
        raise ApiError(422, Reason.INVALID, "League name must be 2-40 characters.")
    check_name(name, "name")
    if visibility not in ("public", "private"):
        raise ApiError(422, Reason.INVALID, "Visibility must be public or private.")
    _validate(capacity, frequency, tz, start_minute)
    lock_resources(conn, [("club", str(club))])
    if _live_count(conn, club) >= settings.max_live_seasons:
        raise ApiError(409, Reason.SEASON_CAP, f"You can be in at most {settings.max_live_seasons} live seasons.")
    lid = conn.execute(text("insert into leagues (name, commissioner_club_id, visibility) "
                            "values (:n,:c,:v) returning id"),
                       {"n": name, "c": club, "v": visibility}).scalar_one()
    sid = conn.execute(text(
        "insert into seasons (league_id, number, capacity, frequency, timezone, start_minute, "
        "recruiting_deadline) values (:l,1,:cap,:f,:tz,:sm, now() + make_interval(days => :d)) "
        "returning id"), {"l": lid, "cap": capacity, "f": frequency, "tz": tz, "sm": start_minute,
                          "d": RECRUIT_DAYS}).scalar_one()
    conn.execute(text("insert into season_members (season_id, club_id) values (:s,:c)"),
                 {"s": sid, "c": club})
    token = _new_invite(conn, sid)
    return _view(_get(conn, club, sid), club, token)


def _join(conn: Connection, club: UUID, season_id: UUID) -> dict[str, Any]:
    lock_resources(conn, [("season", str(season_id))])
    lock_resources(conn, [("club", str(club))])
    s = conn.execute(text("select status, capacity from seasons where id=:s for update"),
                     {"s": season_id}).one()
    if s.status != "recruiting":
        raise ApiError(409, Reason.SEASON_CLOSED, "This season is no longer recruiting.")
    if conn.execute(text("select 1 from season_members where season_id=:s and club_id=:c"),
                    {"s": season_id, "c": club}).first():
        raise ApiError(409, Reason.ALREADY_MEMBER, "You are already in this season.")
    n = conn.execute(text("select count(*) from season_members where season_id=:s"),
                     {"s": season_id}).scalar_one()
    if n >= s.capacity:
        raise ApiError(409, Reason.SEASON_FULL, "This season is full.")
    if _live_count(conn, club) >= settings.max_live_seasons:
        raise ApiError(409, Reason.SEASON_CAP, f"You can be in at most {settings.max_live_seasons} live seasons.")
    conn.execute(text("insert into season_members (season_id, club_id) values (:s,:c)"),
                 {"s": season_id, "c": club})
    if n + 1 == s.capacity:  # the last seat: schedule the start at least 10 minutes out
        conn.execute(text("update seasons set starts_at = now() + make_interval(mins => :m), "
                          "updated_at=now() where id=:s"), {"m": START_DELAY_MIN, "s": season_id})
        for r in conn.execute(text("select club_id from season_members where season_id=:s"),
                              {"s": season_id}):
            outbox_add(conn, topic=f"club:{r.club_id}", kind="season.full", resource_id=str(season_id),
                       payload={"season_id": str(season_id), "starts_in_minutes": START_DELAY_MIN})
    return get_season(conn, club, season_id)


def join_public(conn: Connection, club: UUID, season_id: UUID) -> dict[str, Any]:
    v = conn.execute(text("select l.visibility from seasons s join leagues l on l.id=s.league_id "
                          "where s.id=:s"), {"s": season_id}).scalar_one_or_none()
    if v != "public":
        raise ApiError(404, Reason.NOT_FOUND, "Season not found.")
    return _join(conn, club, season_id)


def join_invite(conn: Connection, club: UUID, token: str) -> dict[str, Any]:
    sid = conn.execute(text("select id from seasons where invite_hash=:h and invite_expires_at > now() "
                            "and status='recruiting'"), {"h": _hash(token)}).scalar_one_or_none()
    if sid is None:
        raise ApiError(404, Reason.NOT_FOUND, "Invite not found or expired.")
    return _join(conn, club, sid)


def leave(conn: Connection, club: UUID, season_id: UUID) -> dict[str, Any]:
    lock_resources(conn, [("season", str(season_id))])
    lock_resources(conn, [("club", str(club))])
    s = conn.execute(text("select status from seasons where id=:s for update"), {"s": season_id}).one_or_none()
    if s is None or not conn.execute(text("select 1 from season_members where season_id=:s and club_id=:c"),
                                     {"s": season_id, "c": club}).first():
        raise ApiError(404, Reason.NOT_FOUND, "Season not found.")
    if s.status != "recruiting":
        raise ApiError(409, Reason.SEASON_CLOSED, "You cannot leave after the season has started.")
    conn.execute(text("delete from season_members where season_id=:s and club_id=:c"),
                 {"s": season_id, "c": club})
    conn.execute(text("update seasons set starts_at=null, updated_at=now() where id=:s"), {"s": season_id})
    nxt = conn.execute(text("select club_id from season_members where season_id=:s "
                            "order by joined_at, club_id limit 1"), {"s": season_id}).scalar_one_or_none()
    if nxt is None:
        conn.execute(text("update seasons set status='cancelled', cancel_reason='empty', invite_hash=null, "
                          "updated_at=now() where id=:s"), {"s": season_id})
        return {"season_id": season_id, "status": "cancelled"}
    conn.execute(text("update leagues set commissioner_club_id=:n where id=(select league_id from seasons "
                      "where id=:s) and commissioner_club_id=:c"), {"n": nxt, "s": season_id, "c": club})
    return {"season_id": season_id, "status": "left"}


def rotate_invite(conn: Connection, club: UUID, season_id: UUID) -> dict[str, Any]:
    lock_resources(conn, [("season", str(season_id))])
    r = _get(conn, club, season_id)
    if r["commissioner_club_id"] != club:
        raise ApiError(403, Reason.FORBIDDEN, "Only the commissioner can rotate the invite.")
    if r["status"] != "recruiting":
        raise ApiError(409, Reason.SEASON_CLOSED, "This season is no longer recruiting.")
    token = _new_invite(conn, season_id)
    return _view(_get(conn, club, season_id), club, token)


def update_season(conn: Connection, club: UUID, season_id: UUID, *, name: str | None,
                  capacity: int | None, frequency: int | None, tz: str | None,
                  start_minute: int | None) -> dict[str, Any]:
    """Format/name changes are allowed only while the commissioner is alone in a recruiting season."""
    lock_resources(conn, [("season", str(season_id))])
    r = _get(conn, club, season_id)
    if r["commissioner_club_id"] != club:
        raise ApiError(403, Reason.FORBIDDEN, "Only the commissioner can edit this season.")
    if r["status"] != "recruiting" or r["member_count"] > 1:
        raise ApiError(409, Reason.SEASON_CLOSED, "The format is locked once others have joined.")
    cap, fr = capacity or r["capacity"], frequency or r["frequency"]
    z, sm = tz or r["timezone"], r["start_minute"] if start_minute is None else start_minute
    _validate(cap, fr, z, sm)
    conn.execute(text("update seasons set capacity=:c, frequency=:f, timezone=:z, start_minute=:m, "
                      "updated_at=now() where id=:s"), {"c": cap, "f": fr, "z": z, "m": sm, "s": season_id})
    if name is not None:
        name = " ".join(name.split())
        if not 2 <= len(name) <= 40:
            raise ApiError(422, Reason.INVALID, "League name must be 2-40 characters.")
        check_name(name, "name")
        conn.execute(text("update leagues set name=:n where id=:l"), {"n": name, "l": r["league_id"]})
    return get_season(conn, club, season_id)


def discover(conn: Connection, me: UUID, limit: int = 20) -> list[dict[str, Any]]:
    rows = conn.execute(text(
        _SEL + " where s.status='recruiting' and l.visibility='public' and "
        "(select count(*) from season_members m where m.season_id=s.id) < s.capacity "
        "order by s.created_at desc, s.id limit :n"), {"me": me, "n": limit}).mappings().all()
    return [_view(r, me) for r in rows]


def my_seasons(conn: Connection, me: UUID) -> list[dict[str, Any]]:
    rows = conn.execute(text(
        _SEL + " where exists(select 1 from season_members m where m.season_id=s.id and m.club_id=:me) "
        "order by s.created_at desc, s.id limit 50"), {"me": me}).mappings().all()
    return [_view(r, me) for r in rows]


def members(conn: Connection, me: UUID, season_id: UUID) -> list[dict[str, Any]]:
    _get(conn, me, season_id)
    return [{"club_id": r.id, "name": r.name, "city": r.city, "is_commissioner": r.is_c}
            for r in conn.execute(text(
                "select c.id, c.name, c.city, (c.id = l.commissioner_club_id) as is_c from season_members m "
                "join clubs c on c.id=m.club_id join seasons s on s.id=m.season_id "
                "join leagues l on l.id=s.league_id where m.season_id=:s order by m.joined_at, c.id"),
                {"s": season_id})]


def cancel_due(engine: Engine, limit: int = 50) -> int:
    """Worker sweeper: a season still short of members after its recruiting deadline is cancelled."""
    ids = run_in_transaction(engine, lambda c: [r.id for r in c.execute(text(
        "select s.id from seasons s where s.status='recruiting' and s.starts_at is null and "
        "s.recruiting_deadline <= now() order by s.recruiting_deadline limit :n"), {"n": limit})])
    done = 0

    def one(c: Connection, sid: UUID) -> int:
        lock_resources(c, [("season", str(sid))])
        r = c.execute(text("update seasons set status='cancelled', cancel_reason='recruiting_timeout', "
                           "invite_hash=null, updated_at=now() where id=:s and status='recruiting' and "
                           "starts_at is null and recruiting_deadline <= now() returning id"),
                      {"s": sid}).first()
        if r is None:
            return 0
        for m in c.execute(text("select club_id from season_members where season_id=:s"), {"s": sid}):
            outbox_add(c, topic=f"club:{m.club_id}", kind="season.cancelled", resource_id=str(sid),
                       payload={"season_id": str(sid), "reason": "recruiting_timeout"})
        return 1

    for sid in ids:
        done += run_in_transaction(engine, lambda c, sid=sid: one(c, sid))  # type: ignore[misc]
    return done


def new_season(conn: Connection, club: UUID, league_id: UUID) -> dict[str, Any]:
    """Commissioner opts in to another season: same format, fresh recruiting room, new invite."""
    lock_resources(conn, [("club", str(club))])
    lg = conn.execute(text("select commissioner_club_id from leagues where id=:l for update"),
                      {"l": league_id}).one_or_none()
    if lg is None or lg.commissioner_club_id != club:
        raise ApiError(404, Reason.NOT_FOUND, "League not found.")
    last = conn.execute(text("select * from seasons where league_id=:l order by number desc limit 1"),
                        {"l": league_id}).mappings().one()
    if last["status"] not in ("completed", "cancelled"):
        raise ApiError(409, Reason.SEASON_CLOSED, "The current season is still live.")
    if _live_count(conn, club) >= settings.max_live_seasons:
        raise ApiError(409, Reason.SEASON_CAP, f"You can be in at most {settings.max_live_seasons} live seasons.")
    sid = conn.execute(text(
        "insert into seasons (league_id, number, capacity, frequency, timezone, start_minute, recruiting_deadline) "
        "values (:l,:n,:cap,:f,:tz,:sm, now() + make_interval(days => :d)) returning id"),
        {"l": league_id, "n": last["number"] + 1, "cap": last["capacity"], "f": last["frequency"],
         "tz": last["timezone"], "sm": last["start_minute"], "d": RECRUIT_DAYS}).scalar_one()
    conn.execute(text("insert into season_members (season_id, club_id) values (:s,:c)"), {"s": sid, "c": club})
    token = _new_invite(conn, sid)
    return _view(_get(conn, club, sid), club, token)
