"""System lot feeder (contract section 6, policy v1): the market always has players to bid on, but
supply is bounded and accounted for. No user player is ever cloned.

Bounds: weekly quota = 45% of free roster slots across clubs (never above the 60% cap), at most 8
lots per run, at most 40 system lots open at once, and a pool of at most 30 unsold players (older
ones are archived). Unbid players return to the pool and are re-listed before any new player is
minted, so supply grows only when the pool is empty. Roles are rotated by lowest open supply.

Policy v2-scout-only (founder decision 2027-01-01): while the `scouting` flag is on, scouting is the only
way new players enter the game. The feeder lists nothing, launch seeding adds nothing, lots already open run
to their end, and players left in the pool (unsold or released) leave the game (status 'released'). Release
sends a player straight to 'released' in this mode (app/domains/players/release.py)."""
import secrets
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.db import lock_resources
from app.domains.players.starter import ATTRS, MAX_ROSTER
from app.domains.players.training import current_week
from app.domains.squad import overseas
from app.engine.v3 import engine as v3
from app.workers.queue import Job, enqueue

POLICY = "v1-0.45"
POLICY_SCOUT_ONLY = "v2-scout-only"
QUOTA_PCT, QUOTA_CAP_PCT = 45, 60
BATCH, MAX_OPEN, POOL_CAP = 8, 40, 30
SYSTEM_RESERVE_LAKH, SYSTEM_HOURS = 400, 24


def scout_only(conn: Connection) -> bool:
    """True while scouting is on: no "New talent" lots, released players leave the game."""
    return bool(conn.execute(text(
        "select coalesce((select enabled from feature_flags where name='scouting'), false)")).scalar_one())


def _retire_pool(conn: Connection) -> int:
    """Scout-only mode: every pool player who is not in an open or pending lot leaves the game."""
    rows = conn.execute(text(
        "update players set status='released', updated_at=now() where status='system_pool' and not exists "
        "(select 1 from auctions a where a.player_id=players.id and a.status in ('open','pending')) "
        "returning id")).all()
    for r in rows:
        conn.execute(text("insert into player_history (player_id,club_id,from_status,to_status,reason) "
                          "values (:p,null,'system_pool','released','new_talent_off')"), {"p": r.id})
    return len(rows)


def _quota(conn: Connection) -> int:
    free = conn.execute(text(
        "select coalesce(sum(greatest(0, :m - n)),0) from (select cl.id, "
        "(select count(*) from players p where p.club_id=cl.id and p.status='owned') n "
        "from clubs cl where cl.released_at is null) t"), {"m": MAX_ROSTER}).scalar_one()
    return int(min(free * QUOTA_PCT // 100, free * QUOTA_CAP_PCT // 100))


def _next_role(conn: Connection) -> str:
    supply = {r: 0 for r in dict.fromkeys(v3.ROLES)}
    for r in conn.execute(text(
            "select p.role, count(*) n from auctions a join players p on p.id=a.player_id "
            "where a.kind='system' and a.status='open' group by p.role")):
        supply[r.role] = int(r.n)
    return min(supply, key=lambda k: (supply[k], list(supply).index(k)))


def _take_player(conn: Connection, role: str) -> UUID:
    pid = conn.execute(text(
        "select id from players where status='system_pool' and role=:r and not exists "
        "(select 1 from auctions a where a.player_id=players.id and a.status in ('open','pending')) "
        "order by created_at, id limit 1"), {"r": role}).scalar_one_or_none()
    if pid is not None:
        return UUID(str(pid))
    seed = secrets.randbits(63)
    p = v3.make_player(f"sys-{secrets.token_hex(8)}", role, seed)  # type: ignore[no-untyped-call]
    new = conn.execute(text(
        "insert into players (status,name,role,batting,bowling,fielding,pace_handling,spin_handling,"
        "power,accuracy,composure,form,rating,potential,age,retire_age,nationality) values ('system_pool',:name,"
        ":role,:batting,:bowling,:fielding,:pace_handling,:spin_handling,:power,:accuracy,:composure,"
        ":form,:rating,:potential,:age,:retire_age,:nat) returning id"),
        {"nat": overseas.pool_nationality(conn, secrets.randbelow(2**53) / 2**53),
         **{k: p[k] for k in ("name", "role", "form", "rating", "potential", "age", "retire_age", *ATTRS)}}
    ).scalar_one()
    conn.execute(text("insert into player_history (player_id,club_id,to_status,reason) "
                      "values (:p,null,'system_pool','system_mint')"), {"p": new})
    return UUID(str(new))


def _trim_pool(conn: Connection) -> int:
    rows = conn.execute(text(
        "select id from players where status='system_pool' and not exists (select 1 from auctions a "
        "where a.player_id=players.id and a.status in ('open','pending')) "
        "order by created_at desc, id offset :keep"), {"keep": POOL_CAP}).all()
    for r in rows:
        conn.execute(text("update players set status='released', updated_at=now() where id=:p"), {"p": r.id})
        conn.execute(text("insert into player_history (player_id,club_id,from_status,to_status,reason) "
                          "values (:p,null,'system_pool','released','pool_trim')"), {"p": r.id})
    return len(rows)


def feed_system_lots(conn: Connection) -> dict[str, Any]:
    lock_resources(conn, [("market", "cycle")])
    week = current_week(conn)
    if scout_only(conn):
        return {"week": week, "policy": POLICY_SCOUT_ONLY, "quota": 0, "issued_before": 0, "issued": 0,
                "trimmed": _retire_pool(conn)}
    quota = _quota(conn)
    cyc = conn.execute(text(
        "insert into market_cycles (week, quota, policy_version) values (:w,:q,:v) "
        "on conflict (week) do update set quota=greatest(market_cycles.quota, excluded.quota), "
        "updated_at=now() returning quota, issued"), {"w": week, "q": quota, "v": POLICY}).one()
    open_sys = conn.execute(text("select count(*) from auctions where kind='system' and "
                                 "status='open'")).scalar_one()
    room = max(0, min(BATCH, cyc.quota - cyc.issued, MAX_OPEN - open_sys))
    issued = 0
    for _ in range(room):
        pid = _take_player(conn, _next_role(conn))
        lock_resources(conn, [("player", str(pid))])
        a = conn.execute(text(
            "insert into auctions (player_id, seller_club_id, kind, reserve_lakh, current_price_lakh, "
            "original_end_at, end_at) values (:p, null, 'system', :r, :r, "
            "now() + make_interval(hours => :h), now() + make_interval(hours => :h)) returning id"),
            {"p": pid, "r": SYSTEM_RESERVE_LAKH, "h": SYSTEM_HOURS}).scalar_one()
        enqueue(conn, kind="auction.settle", dedupe_key=f"settle:{a}:0", ref=str(a),
                run_in_seconds=SYSTEM_HOURS * 3600)
        issued += 1
    if issued:
        conn.execute(text("update market_cycles set issued=issued+:n, updated_at=now() where week=:w"),
                     {"n": issued, "w": week})
    return {"week": week, "policy": POLICY, "quota": cyc.quota, "issued_before": cyc.issued, "issued": issued,
            "trimmed": _trim_pool(conn)}


SEED_TARGET, SEED_HOURS = 100, 168


def seed_initial_lots(conn: Connection, target: int = SEED_TARGET, hours: int = SEED_HOURS) -> dict[str, Any]:
    """Launch seeding: top the market up to `target` open system lots, ignoring the weekly quota (one-off,
    run by hand like migrations). Idempotent: a second run adds only what is missing. Lots run `hours`
    long (default 7 days) so a market without a worker is not empty the next day."""
    lock_resources(conn, [("market", "cycle")])
    if scout_only(conn):
        return {"open_before": 0, "added": 0, "open_after": 0, "policy": POLICY_SCOUT_ONLY}
    open_sys = int(conn.execute(text("select count(*) from auctions where kind='system' and "
                                     "status='open'")).scalar_one())
    added = 0
    for _ in range(max(0, target - open_sys)):
        pid = _take_player(conn, _next_role(conn))
        lock_resources(conn, [("player", str(pid))])
        a = conn.execute(text(
            "insert into auctions (player_id, seller_club_id, kind, reserve_lakh, current_price_lakh, "
            "original_end_at, end_at) values (:p, null, 'system', :r, :r, "
            "now() + make_interval(hours => :h), now() + make_interval(hours => :h)) returning id"),
            {"p": pid, "r": SYSTEM_RESERVE_LAKH, "h": hours}).scalar_one()
        enqueue(conn, kind="auction.settle", dedupe_key=f"settle:{a}:0", ref=str(a),
                run_in_seconds=hours * 3600)
        added += 1
    return {"open_before": open_sys, "added": added, "open_after": open_sys + added}


def handle_feed(conn: Connection, job: Job) -> None:
    feed_system_lots(conn)
