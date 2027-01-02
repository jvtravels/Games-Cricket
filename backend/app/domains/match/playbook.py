"""Tactical playbooks (policy playbook-v1): a manager's ordered list of conditional instructions that the match
follows by itself, live or offline. Nothing in the engine changes.

A playbook is a list of rules `{"when", "at", "do"}`. List order is priority: for each part of an over's command
(batting approach, bowling approach, bowler, Impact Player) the first rule whose situation holds decides it.

- Rules only fill what the manager's own command for that over left out, so a live choice always wins.
- Situations read only what has already happened (score, wickets, overs, bowling figures so far). No ball is
  simulated and no random number is drawn, so a playbook can't reveal anything about future deliveries.
- Bowler choices stay inside the engine's own top two for the over (the same limit bowling plans use), and an
  Impact swap is only made when the engine itself would accept it and the overseas rule allows it.
- An empty command lets the engine suggest its own Impact swap. When a rule fills an empty command, that same
  suggestion is worked out on a copy and sent with it, so the rule changes only what it names.
- The playbook is copied into the match origin at kick-off, so replays of a stored match never change. Origins
  without one replay exactly as before.
"""
import copy
from dataclasses import dataclass
from typing import Any

from app.domains.squad.overseas import blocked


@dataclass(frozen=True)
class Policy:
    version: str
    max_playbooks: int  # per club
    max_rules: int  # per playbook
    name_max: int


POLICY = Policy(version="playbook-v1", max_playbooks=10, max_rules=12, name_max=40)

BAT, BOWL = "bat", "bowl"

# when -> (side it applies to, allowed thresholds or None, allowed actions). Thresholds:
#   early_wickets: wickets down inside the first 10 overs      partnership: runs since the last wicket
#   rrr_high: required run rate (2nd innings)                  lower_order: wickets down
#   scoring_fast: opposition run rate over the last 3 overs    death_reserve: overs a death bowler keeps back
#   impact_bat: wickets down                                   impact_bowl: overs bowled
TRIGGERS: dict[str, tuple[str, tuple[int, ...] | None, tuple[str, ...]]] = {
    "powerplay": (BAT, None, ("bat_attack",)),
    "early_wickets": (BAT, (3, 4), ("bat_safe", "bat_balanced")),
    "partnership": (BAT, (30, 50, 75), ("bat_attack",)),
    "rrr_high": (BAT, (9, 10, 12), ("bat_attack",)),
    "lower_order": (BAT, (7, 8), ("bat_safe", "bat_balanced", "bat_attack")),
    "weak_vs_spin": (BOWL, None, ("bowl_spin",)),
    "scoring_fast": (BOWL, (9, 10, 12), ("bowl_defend", "bowl_attack")),
    "death_reserve": (BOWL, (1, 2), ("bowl_reserve",)),
    "impact_bat": (BAT, (3, 4, 5, 6), ("impact",)),
    "impact_bowl": (BOWL, (8, 10, 12, 14), ("impact",)),
}

# action -> (command field it decides, value for intent actions)
ACTIONS: dict[str, tuple[str, str | None]] = {
    "bat_attack": ("intent", "attack"), "bat_balanced": ("intent", "balanced"), "bat_safe": ("intent", "safe"),
    "bowl_defend": ("intent", "defend"), "bowl_attack": ("intent", "attack"),
    "bowl_spin": ("bowler", None), "bowl_reserve": ("bowler", None), "impact": ("impact", None),
}

SPIN_EDGE = 1.0  # spin must be at least this many runs an over cheaper than pace
SPIN_MIN_BALLS = 12  # each kind needs two overs bowled before the comparison counts
IMPACT_MIN_GAIN = 5  # same threshold the engine uses for its own suggestion


def validate_rules(rules: Any) -> list[dict[str, Any]]:
    """Normalised rules, or ValueError with a message fit to show the manager."""
    if not isinstance(rules, list):
        raise ValueError("Rules must be a list.")  # noqa: TRY004 (shown to the manager as a 422)
    if len(rules) > POLICY.max_rules:
        raise ValueError(f"A playbook can have up to {POLICY.max_rules} instructions.")
    out = []
    for r in rules:
        if not isinstance(r, dict) or r.get("when") not in TRIGGERS:
            raise ValueError("Unknown match situation.")
        _, ats, dos = TRIGGERS[r["when"]]
        at = r.get("at")
        if ats is None:
            if at is not None:
                raise ValueError("That situation has no threshold.")
        elif at not in ats:
            raise ValueError("Pick one of the listed thresholds.")
        if r.get("do") not in dos:
            raise ValueError("That response doesn't fit the situation.")
        out.append({"when": r["when"], "at": at, "do": r["do"]})
    return out


def _last_wicket_runs(s: dict[str, Any]) -> int:
    n = len(s["innings"])
    for e in reversed(s["events"]):
        if e.get("type") == "delivery" and e.get("innings") == n and e.get("outcome") == "W":
            return int(e["runs"])
    return 0


def _recent_rate(i: dict[str, Any], overs: int = 3) -> float | None:
    done = i["overs"]
    if len(done) < overs:
        return None
    before = int(done[-overs - 1]["score"].split("/")[0]) if len(done) > overs else 0
    return float(i["runs"] - before) / overs


def _kind(eng: Any, p: dict[str, Any]) -> str | None:
    k = getattr(eng, "bowl_kind", None)
    if k is not None:
        return k(p)  # type: ignore[no-any-return]
    return "spin" if p["role"] == "Spinner" else "pace" if p["role"] == "Fast bowler" else None


def _weak_vs_spin(eng: Any, s: dict[str, Any], i: dict[str, Any]) -> bool:
    tally = {"spin": [0, 0], "pace": [0, 0]}
    for pid, f in i["bowlers"].items():
        k = _kind(eng, s["teams"][i["bowl"]]["players"][pid])
        if k in tally:
            tally[k][0] += f["balls"]
            tally[k][1] += f["runs"]
    (sb, sr), (pb, pr) = tally["spin"], tally["pace"]
    if sb < SPIN_MIN_BALLS or pb < SPIN_MIN_BALLS:
        return False
    return sr * 6 / sb + SPIN_EDGE <= pr * 6 / pb


def holds(eng: Any, s: dict[str, Any], when: str, at: int | None) -> bool:
    """Whether a situation holds before the next over. Reads only the past."""
    i = eng.current(s)
    over = i["balls"] // 6
    if when == "powerplay":
        return bool(over < 6)
    if when == "early_wickets":
        return bool(over < 10 and i["wickets"] >= (at or 0))
    if when == "partnership":
        return bool(i["runs"] - _last_wicket_runs(s) >= (at or 0))
    if when == "rrr_high":
        t = eng.target(s)
        return bool(t) and bool((t - i["runs"]) * 6 / max(1, 120 - i["balls"]) >= (at or 0))
    if when in ("lower_order", "impact_bat"):
        return bool(i["wickets"] >= (at or 0))
    if when == "weak_vs_spin":
        return _weak_vs_spin(eng, s, i)
    if when == "scoring_fast":
        rate = _recent_rate(i)
        return rate is not None and rate >= (at or 0)
    if when == "death_reserve":
        return bool(over < 15)
    if when == "impact_bowl":
        return bool(over >= (at or 0))
    return False


def _is_death(eng: Any, p: dict[str, Any]) -> bool:
    spec = getattr(eng, "specialisations", None)
    if spec is not None:
        return bool("death" in spec(p)[1])
    return bool(p["role"] == "Fast bowler" and p["accuracy"] >= p["bowling"] + 1)


def _auto_impact(eng: Any, s: dict[str, Any], trial: dict[str, Any], side: int) -> dict[str, Any] | None:
    """The swap the engine would suggest for an empty command, minus players the overseas rule keeps off."""
    if (s.get("overseas") or {}).get(str(side)):
        probe = copy.deepcopy(trial)
        probe["teams"][side]["bench"] = [b for b in probe["teams"][side]["bench"] if not blocked(s, side, b)]
        return eng.recommend_impact(probe, side)  # type: ignore[no-any-return]
    return eng.recommend_impact(trial, side)  # type: ignore[no-any-return]


def _best_swap(eng: Any, s: dict[str, Any], trial: dict[str, Any], side: int) -> dict[str, Any] | None:
    """Engine-style best Impact swap (largest gain of at least IMPACT_MIN_GAIN), legal now, overseas-safe."""
    t = trial["teams"][side]
    i = eng.current(trial)
    if t["impact_used"]:
        return None
    batting = i["bat"] == side
    best: tuple[int, str, str] | None = None
    for incoming in t["bench"]:
        if blocked(s, side, incoming):
            continue
        pin = t["players"][incoming]
        if not batting and not eng.is_bowler(pin):
            continue
        for outgoing in t["xi"]:
            if batting and outgoing not in i["remaining"]:
                continue
            pout = t["players"][outgoing]
            gain = pin["batting"] - pout["batting"] if batting else pin["bowling"] - pout["bowling"]
            if gain < IMPACT_MIN_GAIN or (best is not None and (gain, incoming, outgoing) <= best):
                continue
            try:
                eng.impact(copy.deepcopy(trial), side, incoming, outgoing)
            except (ValueError, KeyError):
                continue
            best = (gain, incoming, outgoing)
    return {"incoming": best[1], "outgoing": best[2]} if best else None


def _pick_bowler(eng: Any, trial: dict[str, Any], action: str, intent: str, keep: int | None) -> str | None:
    from app.domains.match.policy import engine_top_two  # local: policy imports this module

    top = engine_top_two(eng, trial, intent)
    i = eng.current(trial)
    side = i["bowl"]
    players = trial["teams"][side]["players"]
    if action == "bowl_spin":
        return next((p for p in top if _kind(eng, players[p]) == "spin"), None)
    # bowl_reserve: skip a death bowler who would be left with `keep` overs or fewer for the death
    def spare(pid: str) -> bool:
        left = (24 - i["bowlers"].get(pid, {}).get("balls", 0)) // 6
        return not (_is_death(eng, players[pid]) and left <= (keep or 0))
    if spare(top[0]):
        return None  # the engine's own choice already keeps the death bowlers back
    return next((p for p in top[1:] if spare(p)), None)


def _rules(pb: dict[str, Any], role: str, field: str) -> list[tuple[int, dict[str, Any]]]:
    """This side's rules that decide `field`, in priority order, skipping any that don't fit (older data)."""
    out = []
    for n, r in enumerate(pb.get("rules") or []):
        trig = TRIGGERS.get(str(r.get("when")))
        if trig and trig[0] == role and r.get("do") in trig[2] and ACTIONS[r["do"]][0] == field:
            out.append((n, r))
    return out


def apply(eng: Any, s: dict[str, Any], step: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """`step` with each side's playbook filled in, and what the playbooks did (for the action history).
    Without a playbook on either side, `step` comes back unchanged with an empty list."""
    if s.get("phase") != "live" or not any(t["plan"].get("playbook") for t in s["teams"]):
        return step, []
    i = eng.current(s)
    bat = i["bat"]
    over = i["balls"] // 6
    out = dict(step)
    log: list[dict[str, Any]] = []
    trial = copy.deepcopy(s)  # follows the Impact swaps the engine will make, in its order
    for side in (bat, i["bowl"]):
        sent = step.get(str(side)) or {}
        pb = s["teams"][side]["plan"].get("playbook") or {}
        role = BAT if side == bat else BOWL
        cmd = dict(sent)
        chosen: dict[str, tuple[int, dict[str, Any]]] = {}
        if "intent" not in sent:
            for n, r in _rules(pb, role, "intent"):
                if holds(eng, s, r["when"], r.get("at")):
                    cmd["intent"] = ACTIONS[r["do"]][1]
                    chosen["intent"] = (n, r)
                    break
        if "impact" not in sent:
            for n, r in _rules(pb, role, "impact"):
                if holds(eng, s, r["when"], r.get("at")):
                    v = _best_swap(eng, s, trial, side)
                    if v is not None:
                        cmd["impact"] = v
                        chosen["impact"] = (n, r)
                        break
        # the swap this side will make: a rule's, the manager's, or the engine's own suggestion (empty command)
        auto = _auto_impact(eng, s, trial, side) if not sent and "impact" not in chosen else None
        swap = cmd.get("impact") if ("impact" in chosen or "impact" in sent) else auto
        if swap:
            try:
                eng.impact(trial, side, swap["incoming"], swap["outgoing"])
            except (ValueError, KeyError):
                pass  # an illegal stored swap: the engine raises on the real state and the caller falls back
        if role == BOWL and "bowler" not in sent:
            intent = cmd.get("intent", s["teams"][side]["plan"].get("bowl", "adaptive"))
            for n, r in _rules(pb, role, "bowler"):
                if not holds(eng, s, r["when"], r.get("at")):
                    continue
                try:
                    pick = _pick_bowler(eng, trial, r["do"], intent, r.get("at"))
                except ValueError:
                    pick = None  # no legal bowler at all: leave it to the engine
                if pick is not None:
                    cmd["bowler"] = pick
                    chosen["bowler"] = (n, r)
                    break
        if not chosen:
            continue
        if not sent and "impact" not in chosen:
            cmd["impact"] = auto  # an empty command would have let the engine make this swap; keep it
        out[str(side)] = cmd
        for fld, (n, r) in sorted(chosen.items(), key=lambda x: x[1][0]):
            entry: dict[str, Any] = {"innings": len(s["innings"]), "over": over, "side": side, "rule": n,
                                     "when": r["when"], "at": r.get("at"), "do": r["do"]}
            if fld in ("bowler", "impact"):
                entry[fld] = cmd[fld]
            log.append(entry)
    return out, log
