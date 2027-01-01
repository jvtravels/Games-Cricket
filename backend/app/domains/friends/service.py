"""Friends (flag friends, default off). Requests go to a club by name; the addressee accepts or declines.
Compare shows aggregate squad numbers only, and only between accepted friends: never player names,
wallet balances, bids or tactics (CLAUDE.md rule amendment d)."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources
from app.domains.clubs.service import normalize
from app.workers.queue import outbox_add

MAX_FRIENDS, MAX_PENDING_OUT = 50, 20


def _require(conn: Connection) -> None:
    on = conn.execute(text("select coalesce((select enabled from feature_flags where name='friends'), false)")
                      ).scalar_one()
    if not on:
        raise ApiError(404, Reason.NOT_FOUND, "Not available.")


def _pair_lock(conn: Connection, a: UUID, b: UUID) -> None:
    lock_resources(conn, [("friends", str(x)) for x in sorted([a, b], key=str)])


def _row(conn: Connection, a: UUID, b: UUID) -> Any:
    return conn.execute(text(
        "select id, requester_club_id, addressee_club_id, status from friendships "
        "where least(requester_club_id, addressee_club_id)=least(cast(:a as uuid), cast(:b as uuid)) "
        "and greatest(requester_club_id, addressee_club_id)=greatest(cast(:a as uuid), cast(:b as uuid))"),
        {"a": a, "b": b}).one_or_none()


def _count_friends(conn: Connection, club: UUID) -> int:
    return int(conn.execute(text("select count(*) from friendships where status='accepted' and "
                                 "(requester_club_id=:c or addressee_club_id=:c)"), {"c": club}).scalar_one())


def list_all(conn: Connection, club: UUID) -> dict[str, Any]:
    _require(conn)
    rows = conn.execute(text(
        "select f.status, f.requester_club_id, f.created_at, o.id club_id, o.name, o.city "
        "from friendships f join clubs o on o.id = case when f.requester_club_id=:c "
        "then f.addressee_club_id else f.requester_club_id end "
        "where f.requester_club_id=:c or f.addressee_club_id=:c order by o.name"), {"c": club}).all()
    out: dict[str, list[dict[str, Any]]] = {"friends": [], "incoming": [], "outgoing": []}
    for r in rows:
        item = {"club_id": r.club_id, "name": r.name, "city": r.city}
        if r.status == "accepted":
            out["friends"].append(item)
        elif r.requester_club_id == club:
            out["outgoing"].append(item)
        else:
            out["incoming"].append(item)
    return out


def request(conn: Connection, club: UUID, club_name: str) -> dict[str, Any]:
    _require(conn)
    target = conn.execute(text("select id from clubs where name_normalized=:n and not is_platform and released_at is null"),
                          {"n": normalize(club_name)}).scalar_one_or_none()
    if target is None:
        raise ApiError(404, Reason.NOT_FOUND, "No club with that name.")
    if target == club:
        raise ApiError(422, Reason.INVALID, "That is your own club.")
    _pair_lock(conn, club, target)
    if _row(conn, club, target) is not None:
        raise ApiError(409, Reason.FRIEND_CONFLICT, "You already have a request or friendship with this club.")
    if _count_friends(conn, club) >= MAX_FRIENDS:
        raise ApiError(409, Reason.FRIEND_CONFLICT, "Your friends list is full.")
    pending = conn.execute(text("select count(*) from friendships where requester_club_id=:c and "
                                "status='pending'"), {"c": club}).scalar_one()
    if pending >= MAX_PENDING_OUT:
        raise ApiError(409, Reason.FRIEND_CONFLICT, "Too many requests are waiting. Cancel one first.")
    conn.execute(text("insert into friendships (requester_club_id, addressee_club_id) values (:a,:b)"),
                 {"a": club, "b": target})
    outbox_add(conn, topic=f"club:{target}", kind="friend.requested", resource_id=str(club), payload={})
    return {"club_id": target, "status": "pending"}


def accept(conn: Connection, club: UUID, other: UUID) -> dict[str, Any]:
    _require(conn)
    _pair_lock(conn, club, other)
    r = _row(conn, club, other)
    if r is None or r.status != "pending" or r.addressee_club_id != club:
        raise ApiError(409, Reason.FRIEND_CONFLICT, "There is no request from this club to accept.")
    if _count_friends(conn, club) >= MAX_FRIENDS or _count_friends(conn, other) >= MAX_FRIENDS:
        raise ApiError(409, Reason.FRIEND_CONFLICT, "A friends list is full.")
    conn.execute(text("update friendships set status='accepted', responded_at=now() where id=:i"), {"i": r.id})
    outbox_add(conn, topic=f"club:{other}", kind="friend.accepted", resource_id=str(club), payload={})
    return {"club_id": other, "status": "accepted"}


def remove(conn: Connection, club: UUID, other: UUID) -> dict[str, Any]:
    """Decline an incoming request, cancel an outgoing one, or remove a friend."""
    _require(conn)
    _pair_lock(conn, club, other)
    r = _row(conn, club, other)
    if r is None:
        raise ApiError(404, Reason.NOT_FOUND, "Nothing to remove.")
    conn.execute(text("delete from friendships where id=:i"), {"i": r.id})
    return {"club_id": other, "status": "removed"}


_SIDE = (
    "select c.id club_id, c.name, c.city, floor(extract(epoch from now() - c.created_at) / 86400)::int age_days, "
    "(select count(*) from players p where p.club_id=c.id and p.status='owned')::int squad_size, "
    "coalesce((select sum(r) from (select rating r from players p where p.club_id=c.id and p.status='owned' "
    "order by rating desc limit 11) t), 0)::int top11_total from clubs c where c.id=:c")


def _side(conn: Connection, club: UUID) -> dict[str, Any]:
    r = conn.execute(text(_SIDE), {"c": club}).mappings().one()
    out = dict(r)
    n = min(11, out["squad_size"])
    out["top11_average"] = round(out["top11_total"] / n) if n else 0
    return out


def compare(conn: Connection, club: UUID, other: UUID) -> dict[str, Any]:
    _require(conn)
    r = _row(conn, club, other)
    if r is None or r.status != "accepted":
        raise ApiError(404, Reason.NOT_FOUND, "Not available.")  # strangers and pending look identical
    return {"me": _side(conn, club), "them": _side(conn, other), "head_to_head": head_to_head(conn, club, other)}


H2H_RECENT = 5


def head_to_head(conn: Connection, club: UUID, other: UUID) -> dict[str, Any]:
    """Finished meetings between two clubs in any league (SO-03). Results are public once played."""
    rows = conn.execute(text(
        "select f.id, f.scheduled_at, m.outcome, m.winner_club_id, m.reason from fixtures f "
        "join matches m on m.fixture_id=f.id where f.status in ('completed','no_contest') and "
        "((f.home_club_id=:a and f.away_club_id=:b) or (f.home_club_id=:b and f.away_club_id=:a)) "
        "order by f.scheduled_at desc, f.id desc"), {"a": club, "b": other}).all()
    mine = sum(1 for r in rows if r.winner_club_id == club)
    theirs = sum(1 for r in rows if r.winner_club_id == other)
    return {"played": len(rows), "my_wins": mine, "their_wins": theirs, "other": len(rows) - mine - theirs,
            "recent": [{"fixture_id": r.id, "at": r.scheduled_at, "result_text": r.reason,
                        "won": None if r.winner_club_id is None else r.winner_club_id == club}
                       for r in rows[:H2H_RECENT]]}
