"""Player aging and retirement on one global calendar (policy `aging-calendar-v1`).

Every player ages at the same instant: the start of each game year. A game year is 364 UTC days, counted
from a fixed epoch (AGING.epoch). `players.age_year` is the last game year a player was aged into; NULL
means the year the player was created in, so a new player first ages at the next boundary. The engine's
ageing step (attribute decline from 30, batting from 34) is unchanged; only *when* it runs changed.
Time comes from the database clock, never the client.

One cycle per player per transaction, keyed by `age_year` (the year marker is the idempotency key: a
replay finds the player no longer due, and a player several years behind catches up one year per
transaction). Small batches ordered by due time, no
global scan. Retirement applies only to players at/over their private `retire_age` who are not
listed, in an open trade, starter-locked or academy cover; retirement gives no refund. If a club's
squad becomes illegal, nontradable academy cover of the same role is added (contract safety cover)."""
import secrets
from uuid import UUID

from sqlalchemy import Connection, Engine, text

from app.db import lock_resources, run_in_transaction
from app.domains.market.settlement import _recompute_lineup
from app.domains.players.calendar import AGING, sql_params, year_sql
from app.domains.players.development import record_ageing
from app.domains.players.starter import ATTRS, MAX_ROSTER, roster_legal_without
from app.domains.squad import overseas
from app.engine.v3 import engine as v3
from app.workers import sweep

CYCLE_DAYS = AGING.year_days
_AGED = f"coalesce(age_year, {year_sql('created_at')})"   # NULL: the year the player was created in
_DUE = f"status in ('owned','system_pool') and {_AGED} < {year_sql('now()')}"
_params = sql_params


def _blocked(conn: Connection, pid: UUID) -> bool:
    return bool(conn.execute(text(
        "select 1 from auctions where player_id=:p and status in ('open','pending') union all "
        "select 1 from trade_items where player_id=:p and open union all "
        "select 1 from players where id=:p and (nontradable or "
        "(starter_lock_until is not null and starter_lock_until > now()))"), {"p": pid}).first())


def _add_cover(conn: Connection, club: UUID, role: str) -> None:
    p = v3.make_player(f"cover-{secrets.token_hex(8)}", role, secrets.randbits(63))  # type: ignore[no-untyped-call]
    pid = conn.execute(text(
        "insert into players (club_id,name,role,batting,bowling,fielding,pace_handling,spin_handling,"
        "power,accuracy,composure,form,rating,potential,age,retire_age,nontradable,nationality) values (:c,:name,"
        ":role,:batting,:bowling,:fielding,:pace_handling,:spin_handling,:power,:accuracy,:composure,"
        ":form,:rating,:potential,:age,:retire_age,true,:nat) returning id"),
        {"c": club, "nat": overseas.club_country(conn, club), **{k: p[k] for k in ("name", "role", "form", "rating", "potential", "age",
                                         "retire_age", *ATTRS)}}).scalar_one()
    conn.execute(text("insert into player_history (player_id,club_id,to_status,reason,to_club_id) "
                      "values (:p,:c,'owned','academy_cover',:c)"), {"p": pid, "c": club})


def age_one(conn: Connection, pid: UUID) -> str:
    """Returns 'aged' | 'retired' | 'not_due' | 'missing'."""
    row = conn.execute(text("select club_id from players where id=:p"), {"p": pid}).one_or_none()
    if row is None:
        return "missing"
    keys: list[tuple[str, str]] = [("player", str(pid))]
    if row.club_id is not None:
        keys.append(("club", str(row.club_id)))
    lock_resources(conn, keys)
    p = conn.execute(text(f"select *, ({_DUE}) as due, {_AGED} as aged_year from players where id=:p"),
                     {"p": pid, **_params()}).mappings().one()
    club = p["club_id"]
    if not p["due"]:
        return "not_due"
    cycle = (p["last_age_cycle"] or 0) + 1
    d = dict(p)
    d["last_age_cycle"] = cycle - 1
    v3.age_player(d, cycle)  # type: ignore[no-untyped-call]
    record_ageing(conn, pid, club, dict(p), d)
    conn.execute(text(
        "update players set age=:age, power=:power, fielding=:fielding, bowling=:bowling, "
        "batting=:batting, rating=:rating, last_age_cycle=:cy, age_year=:yr, version=version+1, updated_at=now() "
        "where id=:p"), {"p": pid, "cy": cycle, "yr": p["aged_year"] + 1,
                         **{k: d[k] for k in ("age", "power", "fielding",
                                                                       "bowling", "batting", "rating")}})
    conn.execute(text("insert into player_history (player_id,club_id,from_status,to_status,reason) "
                      "values (:p,:c,:s,:s,:r)"), {"p": pid, "c": club, "s": p["status"],
                                                   "r": f"age_cycle_{cycle}"})
    if club is not None:
        conn.execute(text("update clubs set roster_version=roster_version+1 where id=:c"), {"c": club})
    return "retired" if d["age"] >= p["retire_age"] and try_retire(conn, pid) else "aged"


def try_retire(conn: Connection, pid: UUID) -> bool:
    """Caller holds the player (and club) locks. No refund; deferred while blocked."""
    p = conn.execute(text("select club_id, status, role, age, retire_age from players where id=:p"),
                     {"p": pid}).one()
    if p.age < p.retire_age or p.status not in ("owned", "system_pool") or _blocked(conn, pid):
        return False
    conn.execute(text("update players set status='retired', club_id=null, retired_at=now(), version=version+1, "
                      "updated_at=now() where id=:p"), {"p": pid})
    conn.execute(text("insert into player_history (player_id,club_id,from_status,to_status,reason,from_club_id) "
                      "values (:p,:c,:s,'retired','age_retirement',:c)"),
                 {"p": pid, "c": p.club_id, "s": p.status})
    if p.club_id is not None:
        conn.execute(text("delete from lineup_members where club_id=:c and player_id=:p"),
                     {"c": p.club_id, "p": pid})
        n = int(conn.execute(text("select count(*) from players where club_id=:c and status='owned'"),
                             {"c": p.club_id}).scalar_one())
        while n < MAX_ROSTER and not roster_legal_without(conn, p.club_id, set()):
            _add_cover(conn, p.club_id, p.role)
            n += 1
        _recompute_lineup(conn, p.club_id)
        conn.execute(text("update clubs set roster_version=roster_version+1 where id=:c"),
                     {"c": p.club_id})
    return True


def _deferred(conn: Connection, pid: UUID) -> str:
    row = conn.execute(text("select club_id from players where id=:p"), {"p": pid}).one_or_none()
    if row is None:
        return "missing"
    keys = [("player", str(pid))] + ([("club", str(row.club_id))] if row.club_id else [])
    lock_resources(conn, keys)
    return "retired" if try_retire(conn, pid) else "blocked"


def age_due(engine: Engine, limit: int = 50) -> dict[str, int]:
    """Worker sweep: age due players, then retry retirements that were deferred while blocked."""
    ids = run_in_transaction(engine, lambda c: [r.id for r in c.execute(text(
        f"select id from players where {_DUE} order by {_AGED}, created_at limit :n"),
        {**_params(), "n": limit})])
    out = {"aged": 0, "retired": 0}
    for i in ids:
        res = sweep.item("player.age", i, lambda i=i: run_in_transaction(  # type: ignore[misc]
            engine, lambda c: age_one(c, i)))
        if res in out:
            out[res] += 1
    late = run_in_transaction(engine, lambda c: [r.id for r in c.execute(text(
        "select id from players where status in ('owned','system_pool') and age >= retire_age "
        "order by updated_at limit :n"), {"n": limit})])
    for i in late:
        if sweep.item("player.retire", i, lambda i=i: run_in_transaction(  # type: ignore[misc]
                engine, lambda c: _deferred(c, i))) == "retired":
            out["retired"] += 1
    return out
