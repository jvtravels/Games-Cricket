"""Club tactics: captain, vice-captain, designated wicketkeeper, default match plans and a bowling plan.

Plans (bat/bowl) feed the frozen V3 engine through each team's `plan`. The captain/vice-captain
choice is stored and validated now, but it has NO effect on simulation until a new engine version
ships (V3 has no captain concept and is frozen); the app must not promise a gameplay bonus yet.
The designated wicketkeeper is display only too: the engine just requires a wicketkeeper in the XI.

The bowling plan (`bowl_phases`) lists preferred bowlers per phase. It reaches the match only while the
`bowling_plans` flag is on, as a standing bowler choice (see app/domains/match/policy.py).

The Impact choice ('manual' or 'auto') reaches the match only while the `auto_impact` flag is on. With 'auto', the
engine may make the swap in overs the manager does not decide (engine recommend_impact, v4 and later)."""
import json
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.domains.match.policy import PHASES, TOP_TWO
from app.domains.squad.rules import BOWLING_ROLES

PLANS = ("safe", "balanced", "attack", "adaptive")
IMPACT = ("manual", "auto")
PHASE_NAMES = tuple(p[0] for p in PHASES)
MAX_PER_PHASE = 3
_KEEP: Any = object()  # "field not sent": keep the stored value


def bowling_plans_enabled(conn: Connection) -> bool:
    return bool(conn.execute(text("select coalesce((select enabled from feature_flags "
                                  "where name='bowling_plans'), false)")).scalar_one())


def auto_impact_enabled(conn: Connection) -> bool:
    return bool(conn.execute(text("select coalesce((select enabled from feature_flags "
                                  "where name='auto_impact'), false)")).scalar_one())


def _phases(raw: Any) -> dict[str, list[str]]:
    d = raw if isinstance(raw, dict) else json.loads(raw or "{}")
    return {k: [str(x) for x in d.get(k, [])] for k in PHASE_NAMES}


def get_tactics(conn: Connection, club: UUID) -> dict[str, Any]:
    r = conn.execute(text("select * from club_tactics where club_id=:c"), {"c": club}).mappings().one_or_none()
    live = bowling_plans_enabled(conn)
    auto = auto_impact_enabled(conn)
    if r is None:
        return {"captain_id": None, "vice_id": None, "keeper_id": None, "bat_plan": "adaptive",
                "bowl_plan": "adaptive", "impact_plan": "manual", "bowl_phases": _phases({}),
                "bowling_plan_active": live, "auto_impact_active": auto, "version": 0, "captain_effect": False}
    return {"captain_id": r["captain_id"], "vice_id": r["vice_id"], "keeper_id": r["keeper_id"],
            "bat_plan": r["bat_plan"], "bowl_plan": r["bowl_plan"], "impact_plan": r["impact_plan"],
            "bowl_phases": _phases(r["bowl_phases"]), "bowling_plan_active": live, "auto_impact_active": auto,
            "version": r["version"],
            "captain_effect": False}


def put_tactics(conn: Connection, club: UUID, *, expected_version: int, captain_id: UUID | None,
                vice_id: UUID | None, bat_plan: str, bowl_plan: str, impact_plan: str,
                keeper_id: Any = _KEEP, bowl_phases: Any = _KEEP) -> dict[str, Any]:
    """keeper_id / bowl_phases left as _KEEP keep what is stored (older clients don't send them)."""
    if bat_plan not in PLANS or bowl_plan not in PLANS or impact_plan not in IMPACT:
        raise ApiError(422, Reason.INVALID, "Unknown plan.")
    if captain_id is not None and captain_id == vice_id:
        raise ApiError(422, Reason.INVALID, "Captain and vice-captain must be different players.")
    xi = {r.player_id for r in conn.execute(text(
        "select player_id from lineup_members where club_id=:c and kind='XI'"), {"c": club})}
    for pid in (captain_id, vice_id):
        if pid is not None and pid not in xi:
            raise ApiError(422, Reason.INVALID, "Captain and vice-captain must be in your XI.")
    cur_row = conn.execute(text("select version, keeper_id, bowl_phases from club_tactics where club_id=:c "
                                "for update"), {"c": club}).one_or_none()
    cur = cur_row.version if cur_row else 0
    if cur != expected_version:
        raise ApiError(409, Reason.STALE_VERSION, "Your tactics changed. Reload and try again.",
                       details={"version": cur})
    owned = {r.id: r.role for r in conn.execute(text(
        "select id, role from players where club_id=:c and status='owned'"), {"c": club})}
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
    conn.execute(text(
        "insert into club_tactics (club_id,captain_id,vice_id,keeper_id,bat_plan,bowl_plan,impact_plan,"
        "bowl_phases) values (:c,:cap,:v,:k,:b,:w,:i,cast(:ph as jsonb)) on conflict (club_id) do update set "
        "captain_id=:cap, vice_id=:v, keeper_id=:k, bat_plan=:b, bowl_plan=:w, impact_plan=:i, "
        "bowl_phases=cast(:ph as jsonb), version=club_tactics.version+1, updated_at=now()"),
        {"c": club, "cap": captain_id, "v": vice_id, "k": keeper_id, "b": bat_plan, "w": bowl_plan,
         "i": impact_plan, "ph": json.dumps(phases)})
    return get_tactics(conn, club)


def plan_for_engine(conn: Connection, club: UUID, opponent: UUID | None = None,
                    season_id: UUID | None = None) -> dict[str, Any]:
    """The saved plan merged into the engine team's `plan` at kick-off (and stored in the match origin).
    With `opponent`, the club's tactical playbook for this match is included while the `playbooks` flag is on."""
    from app.domains.clubs.playbooks import for_match  # local: playbooks imports the match policy

    r = conn.execute(text("select bat_plan, bowl_plan, impact_plan, bowl_phases from club_tactics where club_id=:c"),
                     {"c": club}).one_or_none()
    out: dict[str, Any] = {}
    if r is not None:
        out = {"bat": r.bat_plan, "bowl": r.bowl_plan}
        phases = {k: v for k, v in _phases(r.bowl_phases).items() if v}
        if phases and bowling_plans_enabled(conn):
            out["bowl_phases"] = phases
            out["bowl_plan_rule"] = TOP_TWO
        if auto_impact_enabled(conn):
            out["impact"] = r.impact_plan
    if opponent is not None:
        pb = for_match(conn, club, opponent, season_id)
        if pb is not None:
            out["playbook"] = pb
    return out
