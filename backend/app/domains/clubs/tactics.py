"""Club tactics: captain, vice-captain, designated wicketkeeper, default match plans and a bowling plan.

Plans (bat/bowl) feed the frozen V3 engine through each team's `plan`. The captain/vice-captain
choice is stored and validated now, but it has NO effect on simulation until a new engine version
ships (V3 has no captain concept and is frozen); the app must not promise a gameplay bonus yet.
The designated wicketkeeper is display only too: the engine just requires a wicketkeeper in the XI.

The bowling plan (`bowl_phases`) lists preferred bowlers per phase. It reaches the match only while the
`bowling_plans` flag is on, as a standing bowler choice (see app/domains/match/policy.py).

The Impact choice ('manual' or 'auto') reaches the match only while the `auto_impact` flag is on, or engine v8 is
on (v8's automatic swap passed its balance gate; v7's did not). With 'auto', the engine may make the swap in overs
the manager does not decide (engine recommend_impact, v4 and later).

Engine v8 (flag `engine_v8`, default off) gives the captain an effect (see app/engine/v8) and uses the saved Super
Over picks (`super_over`: up to three batters and a bowler from the XI)."""
import json
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.domains.match.policy import PHASES, TOP_TWO
from app.domains.squad.rules import BOWLING_ROLES
from app.engine.registry import V8_FEATURES, new_match_version

PLANS = ("safe", "balanced", "attack", "adaptive")
IMPACT = ("manual", "auto")
PHASE_NAMES = tuple(p[0] for p in PHASES)
MAX_PER_PHASE = 3
_KEEP: Any = object()  # "field not sent": keep the stored value


def bowling_plans_enabled(conn: Connection) -> bool:
    return bool(conn.execute(text("select coalesce((select enabled from feature_flags "
                                  "where name='bowling_plans'), false)")).scalar_one())


def v8_enabled(conn: Connection) -> bool:
    """True while new matches start on an engine with the v8 features (v8 or v9)."""
    return new_match_version(conn) in V8_FEATURES


def auto_impact_enabled(conn: Connection) -> bool:
    return bool(conn.execute(text("select coalesce((select enabled from feature_flags "
                                  "where name='auto_impact'), false)")).scalar_one()) or v8_enabled(conn)


def _super_over(raw: Any) -> dict[str, Any]:
    d = raw if isinstance(raw, dict) else json.loads(raw or "{}")
    return {"batters": [str(x) for x in d.get("batters") or []][:3], "bowler": d.get("bowler")}


def _phases(raw: Any) -> dict[str, list[str]]:
    d = raw if isinstance(raw, dict) else json.loads(raw or "{}")
    return {k: [str(x) for x in d.get(k, [])] for k in PHASE_NAMES}


def get_tactics(conn: Connection, club: UUID) -> dict[str, Any]:
    r = conn.execute(text("select * from club_tactics where club_id=:c"), {"c": club}).mappings().one_or_none()
    live = bowling_plans_enabled(conn)
    auto = auto_impact_enabled(conn)
    v8 = v8_enabled(conn)
    if r is None:
        return {"captain_id": None, "vice_id": None, "keeper_id": None, "bat_plan": "adaptive",
                "bowl_plan": "adaptive", "impact_plan": "manual", "bowl_phases": _phases({}),
                "bowling_plan_active": live, "auto_impact_active": auto, "version": 0, "captain_effect": v8,
                "super_over": _super_over({}), "super_over_active": v8}
    return {"captain_id": r["captain_id"], "vice_id": r["vice_id"], "keeper_id": r["keeper_id"],
            "bat_plan": r["bat_plan"], "bowl_plan": r["bowl_plan"], "impact_plan": r["impact_plan"],
            "bowl_phases": _phases(r["bowl_phases"]), "bowling_plan_active": live, "auto_impact_active": auto,
            "version": r["version"], "captain_effect": v8,
            "super_over": _super_over(r["super_over"]), "super_over_active": v8}


def put_tactics(conn: Connection, club: UUID, *, expected_version: int, captain_id: UUID | None,
                vice_id: UUID | None, bat_plan: str, bowl_plan: str, impact_plan: str,
                keeper_id: Any = _KEEP, bowl_phases: Any = _KEEP, super_over: Any = _KEEP) -> dict[str, Any]:
    """keeper_id / bowl_phases / super_over left as _KEEP keep what is stored (older clients don't send them)."""
    if bat_plan not in PLANS or bowl_plan not in PLANS or impact_plan not in IMPACT:
        raise ApiError(422, Reason.INVALID, "Unknown plan.")
    if captain_id is not None and captain_id == vice_id:
        raise ApiError(422, Reason.INVALID, "Captain and vice-captain must be different players.")
    xi = {r.player_id for r in conn.execute(text(
        "select player_id from lineup_members where club_id=:c and kind='XI'"), {"c": club})}
    for pid in (captain_id, vice_id):
        if pid is not None and pid not in xi:
            raise ApiError(422, Reason.INVALID, "Captain and vice-captain must be in your XI.")
    cur_row = conn.execute(text("select version, keeper_id, bowl_phases, super_over from club_tactics "
                                "where club_id=:c for update"), {"c": club}).one_or_none()
    cur = cur_row.version if cur_row else 0
    if cur != expected_version:
        raise ApiError(409, Reason.STALE_VERSION, "Your tactics changed. Reload and try again.",
                       details={"version": cur})
    rows = conn.execute(text("select id, role, bowling from players where club_id=:c and status='owned'"),
                        {"c": club}).all()
    owned = {r.id: r.role for r in rows}
    bowling = {r.id: r.bowling for r in rows}
    if keeper_id is _KEEP:
        keeper_id = cur_row.keeper_id if cur_row else None
    elif keeper_id is not None and (keeper_id not in xi or owned.get(keeper_id) != "Wicketkeeper"):
        raise ApiError(422, Reason.INVALID, "The wicketkeeper must be a wicketkeeper in your XI.")
    if bowl_phases is _KEEP:
        phases = _phases(cur_row.bowl_phases if cur_row else {})
    else:
        phases = {}
        for k, ids in (bowl_phases or {}).items():
            if k not in PHASE_NAMES:
                raise ApiError(422, Reason.INVALID, "Phases are powerplay, middle and death.")
            if len(ids) > MAX_PER_PHASE or len(set(ids)) != len(ids):
                raise ApiError(422, Reason.INVALID,
                               f"Pick up to {MAX_PER_PHASE} different bowlers for each phase.")
            if any(owned.get(i) not in BOWLING_ROLES for i in ids):
                raise ApiError(422, Reason.INVALID,
                               "Bowling plans can only use your fast bowlers, spinners and all-rounders.")
            phases[k] = [str(i) for i in ids]
        phases = _phases(phases)
    if super_over is _KEEP:
        so = _super_over(cur_row.super_over if cur_row else {})
    else:
        so = _check_super_over(super_over or {}, xi, owned, bowling)
    conn.execute(text(
        "insert into club_tactics (club_id,captain_id,vice_id,keeper_id,bat_plan,bowl_plan,impact_plan,"
        "bowl_phases,super_over) values (:c,:cap,:v,:k,:b,:w,:i,cast(:ph as jsonb),cast(:so as jsonb)) "
        "on conflict (club_id) do update set "
        "captain_id=:cap, vice_id=:v, keeper_id=:k, bat_plan=:b, bowl_plan=:w, impact_plan=:i, "
        "bowl_phases=cast(:ph as jsonb), super_over=cast(:so as jsonb), version=club_tactics.version+1, "
        "updated_at=now()"),
        {"c": club, "cap": captain_id, "v": vice_id, "k": keeper_id, "b": bat_plan, "w": bowl_plan,
         "i": impact_plan, "ph": json.dumps(phases), "so": json.dumps(so)})
    return get_tactics(conn, club)


def _check_super_over(raw: dict[str, Any], xi: set[Any], owned: dict[Any, str],
                      bowling: dict[Any, int]) -> dict[str, Any]:
    """Super Over picks must come from the saved XI; the bowler must be able to bowl (engine v8: a frontline bowler,
    or a batter with bowling 30 or more). Legality on the day is checked again by the engine."""
    from app.engine.v8 import engine as v8

    bats = [UUID(str(x)) for x in raw.get("batters") or []]
    bowler = UUID(str(raw["bowler"])) if raw.get("bowler") else None
    if len(bats) > 3 or len(set(bats)) != len(bats):
        raise ApiError(422, Reason.INVALID, "Pick up to three different Super Over batters.")
    if any(b not in xi for b in bats) or (bowler is not None and bowler not in xi):
        raise ApiError(422, Reason.INVALID, "Super Over picks must be in your XI.")
    if bowler is not None and not v8.can_bowl(  # type: ignore[no-untyped-call]
            {"role": owned.get(bowler), "bowling": bowling.get(bowler, 0)}):
        raise ApiError(422, Reason.INVALID, "Your Super Over bowler must be able to bowl.")
    return {"batters": [str(b) for b in bats], "bowler": str(bowler) if bowler else None}


def plan_for_engine(conn: Connection, club: UUID, opponent: UUID | None = None,
                    season_id: UUID | None = None) -> dict[str, Any]:
    """The saved plan merged into the engine team's `plan` at kick-off (and stored in the match origin).
    With `opponent`, the club's tactical playbook for this match is included while the `playbooks` flag is on."""
    from app.domains.clubs.playbooks import for_match  # local: playbooks imports the match policy

    r = conn.execute(text("select bat_plan, bowl_plan, impact_plan, bowl_phases, super_over from club_tactics "
                          "where club_id=:c"), {"c": club}).one_or_none()
    out: dict[str, Any] = {}
    if r is not None:
        out = {"bat": r.bat_plan, "bowl": r.bowl_plan}
        phases = {k: v for k, v in _phases(r.bowl_phases).items() if v}
        if phases and bowling_plans_enabled(conn):
            out["bowl_phases"] = phases
            out["bowl_plan_rule"] = TOP_TWO
        if auto_impact_enabled(conn):
            out["impact"] = r.impact_plan
        so = _super_over(r.super_over)
        if v8_enabled(conn) and (so["batters"] or so["bowler"]):
            out["super_over"] = so  # read by engine v8 only
    if opponent is not None:
        pb = for_match(conn, club, opponent, season_id)
        if pb is not None:
            out["playbook"] = pb
    return out
