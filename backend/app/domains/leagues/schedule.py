"""Deterministic round-robin schedule + timezone-aware, clash-free 30-minute slots.

`circle_rounds` is the classic circle method: for n (even) clubs, n-1 rounds of n/2 pairs; every
pair meets exactly once; the order is fixed by (joined_at, club_id). Matchdays follow a weekly
pattern by frequency, at the commissioner's local time, converted to UTC through zoneinfo (so DST
shifts are honoured). A fixture whose slot is taken (by any season of either club) moves forward in
30-minute steps for at most 7 days; if that fails the whole season is sent to schedule review."""
from datetime import UTC, date, datetime, timedelta
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import Connection, Engine, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources, run_in_transaction
from app.domains.match import conditions
from app.workers import sweep
from app.workers.queue import outbox_add

SLOT = timedelta(minutes=30)
SEARCH = timedelta(days=7)
WEEKDAYS = {1: (5,), 2: (2, 5), 3: (0, 2, 5), 7: (0, 1, 2, 3, 4, 5, 6)}  # Mon=0


def circle_rounds(clubs: list[UUID]) -> list[list[tuple[UUID, UUID]]]:
    n = len(clubs)
    if n % 2 or n < 2:
        raise ValueError("even number of clubs required")
    arr = list(clubs)
    rounds: list[list[tuple[UUID, UUID]]] = []
    for r in range(n - 1):
        pairs = []
        for i in range(n // 2):
            a, b = arr[i], arr[n - 1 - i]
            pairs.append((a, b) if (r + i) % 2 == 0 else (b, a))  # balance home/away
        rounds.append(pairs)
        arr = [arr[0], arr[-1], *arr[1:-1]]
    return rounds


def matchdays(starts_at: datetime, tz: str, start_minute: int, frequency: int, count: int) -> list[datetime]:
    """UTC instants of the first `count` matchdays strictly after the local day of starts_at."""
    zone = ZoneInfo(tz)
    d: date = starts_at.astimezone(zone).date() + timedelta(days=1)
    out: list[datetime] = []
    while len(out) < count:
        if d.weekday() in WEEKDAYS[frequency]:
            local = datetime(d.year, d.month, d.day, start_minute // 60, start_minute % 60, tzinfo=zone)
            out.append(local.astimezone(UTC))
        d += timedelta(days=1)
    return out


def _floor(t: datetime) -> datetime:
    t = t.astimezone(UTC)
    return t.replace(minute=0 if t.minute < 30 else 30, second=0, microsecond=0)


def _place(taken: set[tuple[UUID, datetime]], a: UUID, b: UUID, want: datetime) -> datetime | None:
    t, end = _floor(want), _floor(want) + SEARCH
    while t <= end:
        if (a, t) not in taken and (b, t) not in taken:
            return t
        t += SLOT
    return None


def build_schedule(conn: Connection, season_id: UUID) -> int:
    """Create all league fixtures for a full season. Caller holds the season lock."""
    s = conn.execute(text("select * from seasons where id=:s for update"), {"s": season_id}).mappings().one()
    clubs = [r.club_id for r in conn.execute(text(
        "select club_id from season_members where season_id=:s order by joined_at, club_id"), {"s": season_id})]
    lock_resources(conn, [("club", str(c)) for c in clubs])
    taken = {(r.club_id, r.slot_start) for r in conn.execute(text(
        "select club_id, slot_start from fixture_clubs where club_id = any(:c) and slot_start >= now()"),
        {"c": clubs})}
    rounds = circle_rounds(clubs)
    days = matchdays(s["starts_at"], s["timezone"], s["start_minute"], s["frequency"], len(rounds))
    floor_t = days[0]
    made = 0
    for r, (pairs, day) in enumerate(zip(rounds, days, strict=True), start=1):
        want = max(day, floor_t)
        latest = want
        for home, away in pairs:
            t = _place(taken, home, away, want)
            if t is None:
                raise ApiError(409, Reason.INVALID, "schedule_review")
            taken |= {(home, t), (away, t)}
            fid = conn.execute(text(
                "insert into fixtures (season_id, round, home_club_id, away_club_id, scheduled_at) "
                "values (:s,:r,:h,:a,:t) returning id"), {"s": season_id, "r": r, "h": home, "a": away, "t": t}).scalar_one()
            for c in (home, away):
                conn.execute(text("insert into fixture_clubs (fixture_id, club_id, slot_start) values (:f,:c,:t)"),
                             {"f": fid, "c": c, "t": t})
            conditions.assign_pitch(conn, fid, home, away)  # published now, same for both clubs (flag off: no-op)
            latest = max(latest, t)
            made += 1
        floor_t = latest + SLOT  # the next round never starts before this one's last slot
    return made


def start_season(conn: Connection, season_id: UUID) -> str:
    lock_resources(conn, [("season", str(season_id))])
    s = conn.execute(text("select status, capacity, starts_at from seasons where id=:s for update"),
                     {"s": season_id}).one_or_none()
    if s is None or s.status != "recruiting" or s.starts_at is None:
        return "skipped"
    n = conn.execute(text("select count(*) from season_members where season_id=:s"), {"s": season_id}).scalar_one()
    if n != s.capacity or conn.execute(text("select now() < :t"), {"t": s.starts_at}).scalar_one():
        return "skipped"
    try:
        with conn.begin_nested():
            build_schedule(conn, season_id)
    except ApiError:
        conn.execute(text("update seasons set status='cancelled', cancel_reason='schedule_review', "
                          "invite_hash=null, updated_at=now() where id=:s"), {"s": season_id})
        result, kind = "review", "season.cancelled"
    else:
        conn.execute(text("update seasons set status='active', invite_hash=null, updated_at=now() where id=:s"),
                     {"s": season_id})
        result, kind = "started", "season.started"
    for m in conn.execute(text("select club_id from season_members where season_id=:s"), {"s": season_id}):
        outbox_add(conn, topic=f"club:{m.club_id}", kind=kind, resource_id=str(season_id),
                   payload={"season_id": str(season_id)})
    return result


def start_due(engine: Engine, limit: int = 20) -> int:
    ids = run_in_transaction(engine, lambda c: [r.id for r in c.execute(text(
        "select id from seasons where status='recruiting' and starts_at <= now() order by starts_at limit :n"),
        {"n": limit})])
    started = 0
    for sid in ids:
        if sweep.item("season.start", sid, lambda sid=sid: run_in_transaction(  # type: ignore[misc]
                engine, lambda c: start_season(c, sid))) == "started":
            started += 1
    return started


_RES = ("case when m.outcome in ('home','away','tie') then m.home_runs || '/' || m.home_wickets end as home_score, "
        "case when m.outcome in ('home','away','tie') then m.away_runs || '/' || m.away_wickets end as away_score, "
        "m.winner_club_id, m.reason as result_text")


def fixtures_for(conn: Connection, season_id: UUID) -> list[dict[str, object]]:
    return [dict(r) for r in conn.execute(text(
        "select f.id, f.season_id, f.stage, f.round, f.home_club_id, f.away_club_id, h.name as home_name, "
        "a.name as away_name, f.scheduled_at, f.status, f.pitch, " + _RES + " from fixtures f "
        "join clubs h on h.id=f.home_club_id join clubs a on a.id=f.away_club_id "
        "left join matches m on m.fixture_id=f.id where f.season_id=:s order by f.scheduled_at, f.id"),
        {"s": season_id}).mappings()]


_KIT = ("crest", "kit_primary", "kit_secondary", "kit_pattern")


def _with_badges(r: dict[str, object]) -> dict[str, object]:
    """Both clubs' public identity (name, crest, kit), as opponents see it on match day."""
    for side in ("home", "away"):
        r[f"{side}_badge"] = {"name": r[f"{side}_name"], **{k: r.pop(f"{side}_{k}") for k in _KIT}}
    return r


def calendar(conn: Connection, club: UUID) -> list[dict[str, object]]:
    kit = ", ".join(f"{t}.{k} as {side}_{k}" for t, side in (("h", "home"), ("a", "away")) for k in _KIT)
    return [_with_badges(dict(r)) for r in conn.execute(text(
        "select f.id, f.season_id, l.name as league_name, f.stage, f.round, f.home_club_id, f.away_club_id, "
        "h.name as home_name, a.name as away_name, " + kit + ", f.scheduled_at, f.status, f.pitch, " + _RES + " from fixtures f "
        "join seasons s on s.id=f.season_id join leagues l on l.id=s.league_id "
        "join clubs h on h.id=f.home_club_id join clubs a on a.id=f.away_club_id "
        "left join matches m on m.fixture_id=f.id "
        "where (f.home_club_id=:c or f.away_club_id=:c) and f.status in ('scheduled','live') "
        "order by f.scheduled_at, f.id limit 100"), {"c": club}).mappings()]
