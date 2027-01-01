"""Training suggestion and skill history (spec section 10). Read-only advice: nothing here changes a player,
and the suggestion uses only the manager's own squad (no opponent data, no match RNG, no future balls).

Suggestion score per trainable skill (skills at potential are skipped):
  role weight (main skill 3, other skills that matter for the role 2, fielding 1, anything else 0)
  + 1.5 when the skill is the squad group's weakest relevant skill (batters, bowlers, ...)
  + 1 when the next session would raise it by a point
  + headroom (potential - value) / 10, capped at 1
Ties keep the ATTRS order, so the answer is deterministic."""
from collections.abc import Mapping
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.domains.players.starter import ATTRS

_BAT = ("batting", "power", "pace_handling", "spin_handling", "composure")
RELEVANT: dict[str, tuple[str, ...]] = {
    "Opener": _BAT, "Anchor": _BAT, "Middle order": _BAT, "Finisher": _BAT,
    "Wicketkeeper": ("batting", "fielding", "pace_handling", "spin_handling", "composure"),
    "Fast bowler": ("bowling", "accuracy", "composure"),
    "Spinner": ("bowling", "accuracy", "composure"),
    "All-rounder": ("batting", "bowling", "power", "accuracy", "composure"),
}
MAIN = {"Fast bowler": "bowling", "Spinner": "bowling", "All-rounder": "bowling"}
GROUP = {"Fast bowler": "bowlers", "Spinner": "bowlers", "All-rounder": "all-rounders", "Wicketkeeper": "keepers"}
LABEL = {"batting": "batting", "bowling": "bowling", "fielding": "fielding", "pace_handling": "playing pace",
         "spin_handling": "playing spin", "power": "power hitting", "accuracy": "accuracy", "composure": "composure"}


def _group(role: str) -> str:
    return GROUP.get(role, "batters")


def _weight(role: str, skill: str) -> float:
    if skill == MAIN.get(role, "batting"):
        return 3.0
    if skill in RELEVANT.get(role, ()):
        return 2.0
    return 1.0 if skill == "fielding" else 0.0


def _squad_weakest(conn: Connection, club_id: UUID, role: str) -> str | None:
    """The relevant skill the club's players in this role group are weakest at (lowest average)."""
    roles = [r for r in RELEVANT if _group(r) == _group(role)]
    rows = conn.execute(text("select " + ",".join(f"avg({s})::float as {s}" for s in ATTRS) +
                             " from players where club_id=:c and status='owned' and role = any(:r)"),
                        {"c": club_id, "r": roles}).mappings().one()
    vals = {s: rows[s] for s in RELEVANT.get(role, ()) if rows[s] is not None}
    return min(vals, key=lambda s: vals[s]) if vals else None


def recommendation(conn: Connection, club_id: UUID, role: str, state: dict[str, Any]
                   ) -> tuple[dict[str, Any] | None, str | None]:
    """Returns (suggestion, note). The note explains why there is no suggestion."""
    if state["trained_this_week"]:
        return None, "Already trained this week. A new suggestion comes with next week's session."
    if state["growth_this_cycle"] >= state["growth_cap"]:
        return None, "This player has grown 4 points this cycle. Training resumes in the next 4-week cycle."
    open_skills = [s for s in state["skills"] if not s["at_potential"]]
    if not open_skills:
        return None, "Every skill is at this player's potential. Training cannot raise them further."
    weakest = _squad_weakest(conn, club_id, role)
    potential = state["potential"]

    def score(s: dict[str, Any]) -> float:
        return (_weight(role, s["skill"]) + (1.5 if s["skill"] == weakest else 0.0)
                + (1.0 if s["next_session_upgrade"] else 0.0) + min(1.0, (potential - s["value"]) / 10))

    best = max(open_skills, key=score)  # max keeps the first of equals, so ATTRS order breaks ties
    skill = best["skill"]
    reasons: list[str] = []
    if best["next_session_upgrade"]:
        reasons.append("Ready to go up a point next session.")
    if skill == weakest:
        reasons.append(f"Your {_group(role)} are weakest at {LABEL[skill]}.")
    if len(reasons) < 2 and skill == MAIN.get(role, "batting"):
        reasons.append(f"{LABEL[skill].capitalize()} is this player's main job.")
    if len(reasons) < 2 and _weight(role, skill) >= 2:
        reasons.append(f"{LABEL[skill].capitalize()} matters for a {role.lower()}.")
    if not reasons:
        reasons.append(f"Most room to grow: {potential - best['value']} points below potential.")
    return {"skill": skill, "reasons": reasons[:2]}, None


def history(conn: Connection, club_id: UUID, player_id: UUID, limit: int = 30) -> list[dict[str, Any]]:
    """Skill changes while the player was at this club, newest first. Another club's sessions stay private."""
    rows = conn.execute(text(
        "select * from ("
        " select 'training' as source, skill, skill_before, skill_after, xp_gained, created_at, id"
        " from training_events where player_id=:p and club_id=:c"
        " union all"
        " select source, skill, skill_before, skill_after, null, created_at, id"
        " from player_attribute_changes where player_id=:p and club_id=:c"
        ") h order by created_at desc, id desc limit :n"), {"p": player_id, "c": club_id, "n": limit}).all()
    return [{"source": r.source, "skill": r.skill, "before": r.skill_before, "after": r.skill_after,
             "xp_gained": r.xp_gained, "at": int(r.created_at.timestamp())} for r in rows]


def record_ageing(conn: Connection, player_id: UUID, club_id: UUID | None, before: Mapping[str, Any],
                  after: Mapping[str, Any]) -> None:
    """One row per skill that ageing changed, in the caller's transaction."""
    for s in ATTRS:
        if before[s] != after[s]:
            conn.execute(text("insert into player_attribute_changes (player_id,club_id,source,skill,"
                              "skill_before,skill_after) values (:p,:c,'ageing',:s,:b,:a)"),
                         {"p": player_id, "c": club_id, "s": s, "b": before[s], "a": after[s]})
