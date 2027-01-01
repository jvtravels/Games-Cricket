"""Player aging and retirement (contract: age every 364 UTC days since creation).

One cycle per player per transaction, keyed by `last_age_cycle` (the cycle marker is the
idempotency key: a replay finds the player no longer due). Small batches ordered by due time, no
global scan. Retirement applies only to players at/over their private `retire_age` who are not
listed, in an open trade, starter-locked or academy cover; retirement gives no refund. If a club's
squad becomes illegal, nontradable academy cover of the same role is added (contract safety cover)."""
import secrets
from uuid import UUID

from sqlalchemy import Connection, Engine, text

from app.db import lock_resources, run_in_transaction
from app.domains.market.settlement import _recompute_lineup
from app.domains.players.development import record_ageing
from app.domains.players.starter import ATTRS, MAX_ROSTER, roster_legal_without
from app.engine.v3 import engine as v3
from app.workers import sweep

CYCLE_DAYS = 364
_DUE = ("status in ('owned','system_pool') and now() >= created_at + "
        "make_interval(days => :d * (coalesce(last_age_cycle,0)+1))")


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
        "power,accuracy,composure,form,rating,potential,age,retire_age,nontradable) values (:c,:name,"
        ":role,:batting,:bowling,:fielding,:pace_handling,:spin_handling,:power,:accuracy,:composure,"
        ":form,:rating,:potential,:age,:retire_age,true) returning id"),
        {"c": club, **{k: p[k] for k in ("name", "role", "form", "rating", "potential", "age",
                                         "retire_age", *ATTRS)}}).scalar_one()
    conn.execute(text("insert into player_history (player_id,club_id,to_status,reason) "
                      "values (:p,:c,'owned','academy_cover')"), {"p": pid, "c": club})


def age_one(conn: Connection, pid: UUID) -> str:
    """Returns 'aged' | 'retired' | 'not_due' | 'missing'."""
    row = conn.execute(text("select club_id from players where id=:p"), {"p": pid}).one_or_none()
    if row is None:
        return "missing"
    keys: list[tuple[str, str]] = [("player", str(pid))]
    if row.club_id is not None:
        keys.append(("club", str(row.club_id)))
    lock_resources(conn, keys)
    p = conn.execute(text(f"select *, ({_DUE}) as due from players where id=:p"),
                     {"p": pid, "d": CYCLE_DAYS}).mappings().one()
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
        "batting=:batting, rating=:rating, last_age_cycle=:cy, version=version+1, updated_at=now() "
        "where id=:p"), {"p": pid, "cy": cycle, **{k: d[k] for k in ("age", "power", "fielding",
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
    conn.execute(text("update players set status='retired', club_id=null, version=version+1, "
                      "updated_at=now() where id=:p"), {"p": pid})
    conn.execute(text("insert into player_history (player_id,club_id,from_status,to_status,reason) "
                      "values (:p,:c,:s,'retired','age_retirement')"),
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
        f"select id from players where {_DUE} order by created_at limit :n"),
        {"d": CYCLE_DAYS, "n": limit})])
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
