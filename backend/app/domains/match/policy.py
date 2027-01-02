"""Bowling plan: the manager's saved choice of preferred bowlers for each phase, applied as a standing
bowler command. Nothing in the engine changes.

- It only fills the bowling side's command when the manager didn't pick a bowler for that over, and only
  with a bowler the engine itself lists as eligible (4-over cap, no consecutive overs, a legal finish).
  Under rule TOP_TWO (what new matches store) it is further limited to the engine's own top two for the over.
- An empty command lets the engine suggest an Impact Player swap; a filled one doesn't. So when the plan fills
  an empty command, the same swap the engine would have suggested is computed on a copy and included, so
  the plan changes the bowler and nothing else.
- The plan is read from the team's plan in the match origin (`bowl_phases`), captured when the match starts,
  so replays of a stored match never change. Origins without it replay exactly as before.
- No random number is drawn here: eligibility, impact suggestions and the choice are deterministic.
"""
import copy
from typing import Any

PHASES = (("powerplay", 0, 6), ("middle", 6, 15), ("death", 15, 20))


def phase_of(over: int) -> str:
    return next(name for name, lo, hi in PHASES if lo <= over < hi)


# Plan rule version, stored in the origin plan as `bowl_plan_rule`. Origins without it use the first rule
# (any eligible bowler); none were ever stored because the flag was off. TOP_TWO limits the plan to the two
# bowlers the engine itself ranks best for that over, so a plan steers between good options and can't force
# a weak bowler on (balance check: dev/bowling_plan_balance.py).
TOP_TWO = "engine_top2"


def engine_top_two(eng: Any, s: dict[str, Any], intent: str) -> list[str]:
    """The engine's own first and second choice of bowler for the next over, by its own scoring.

    The second choice is the engine's pick on a copy where the first choice has no overs left. That copy can
    only make others less feasible, so the result is always a subset of the real eligible bowlers."""
    first: str = eng.choose_bowler(s, intent)
    t = copy.deepcopy(s)
    eng.current(t)["bowlers"].setdefault(first, {"balls": 0, "runs": 0, "wickets": 0})["balls"] = 24
    out = [first]
    if eng.eligible_bowlers(t):
        second: str = eng.choose_bowler(t, intent)
        if second in eng.eligible_bowlers(s):
            out.append(second)
    return out


def with_bowling_plan(eng: Any, s: dict[str, Any], step: dict[str, Any]) -> dict[str, Any]:
    """`step` with the plan's bowler added for the bowling side, or `step` unchanged."""
    if s.get("phase") != "live":
        return step
    i = eng.current(s)
    bat, bowl = i["bat"], i["bowl"]
    prefs = (s["teams"][bowl]["plan"].get("bowl_phases") or {}).get(phase_of(i["balls"] // 6)) or []
    oc = step.get(str(bowl)) or {}
    if not prefs or oc.get("bowler"):
        return step
    bc = step.get(str(bat)) or {}
    trial = copy.deepcopy(s)
    auto: dict[str, Any] | None = None
    try:  # the engine's own impact handling, in its order (batting side first)
        for side, c in ((bat, bc), (bowl, oc)):
            v = c.get("impact") or (eng.recommend_impact(trial, side) if not c else None)
            if v:
                eng.impact(trial, side, v["incoming"], v["outgoing"])
                if side == bowl and not oc:
                    auto = v
    except (ValueError, KeyError):
        return step  # an illegal stored command: the caller's fallback handles it
    if s["teams"][bowl]["plan"].get("bowl_plan_rule") == TOP_TWO:
        intent = oc.get("intent", s["teams"][bowl]["plan"].get("bowl", "adaptive"))
        allowed = engine_top_two(eng, trial, intent)
    else:
        allowed = eng.eligible_bowlers(trial)
    pick = next((p for p in prefs if p in allowed), None)
    if pick is None:
        return step
    cmd = {**oc, "bowler": pick}
    if auto is not None:
        cmd["impact"] = auto
    return {**step, str(bowl): cmd}


def advance(eng: Any, s: dict[str, Any], step: dict[str, Any]) -> None:
    """Play one over from `step` (the managers' commands, keyed by side) with each side's standing policy added:
    tactical playbook first (it only fills what the command left out), then the overseas Impact rule, then the
    bowling plan. What the playbooks did is appended to `s["playbook_log"]` once the over has been played, so a
    rejected command never leaves a log entry behind. Raises ValueError like `eng.step_over`."""
    from app.domains.match import playbook  # local: keeps this module free of DB imports
    from app.domains.squad.overseas import guard

    filled, log = playbook.apply(eng, s, step)
    eng.step_over(s, with_bowling_plan(eng, s, guard(eng, s, filled)))
    if log:
        s.setdefault("playbook_log", []).extend(log)


def play(eng: Any, s: dict[str, Any]) -> dict[str, Any]:
    """`eng.play` with bowling plans, playbooks and the overseas Impact rule. Identical to `eng.play` when no
    team has a bowling plan or playbook and the state has no overseas lists (every match before overseas-v1)."""
    if (not any(t["plan"].get("bowl_phases") or t["plan"].get("playbook") for t in s["teams"])
            and not s.get("overseas")):
        return eng.play(s)  # type: ignore[no-any-return]
    while s["phase"] == "live":
        advance(eng, s, {})
    return s
