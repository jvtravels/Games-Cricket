"""Bowling plans (app/domains/match/policy.py) change which bowler bowls and nothing else.

- With no plan, the policy path is byte-identical to the engine's own play for every engine version.
- A plan that names exactly the bowler the engine would have picked gives a byte-identical match, including
  automatic Impact Player swaps (proves the plan doesn't suppress the engine's impact suggestion).
- A preferred bowler bowls when eligible, never breaks the 4-over cap or consecutive-over rule, and the result
  is deterministic for the same seed and plan (so live replays never change).
- No randomness is drawn by the policy itself.
"""
import copy
import hashlib
import json

import pytest

from app.domains.match import policy
from app.engine.registry import engine_for

VERSIONS = ("v3", "v4", "v5", "v6", "v7")


def _team(eng, prefix: str, seed: int):  # type: ignore[no-untyped-def]
    return {"id": prefix, "name": prefix, "players": eng.squad(prefix, seed)}


def _digest(s: dict) -> str:  # type: ignore[type-arg]
    return hashlib.sha256(json.dumps(s, sort_keys=True, default=str).encode()).hexdigest()


def _match(eng, seed: int, impact: str = "auto"):  # type: ignore[no-untyped-def]
    s = eng.new_match(f"m{seed}", _team(eng, "h", seed), _team(eng, "a", seed + 1000), f"seed-{seed}")
    for t in s["teams"]:
        t["plan"]["impact"] = impact
    return s


@pytest.mark.parametrize("version", VERSIONS)
def test_no_plan_is_identical_to_engine_play(version: str) -> None:
    eng = engine_for(version)
    for seed in range(25):
        a, b = _match(eng, seed), _match(eng, seed)
        eng.play(a)
        policy.play(eng, b)
        assert _digest(a) == _digest(b)


def _bowler_of_next_over(eng, s):  # type: ignore[no-untyped-def]
    """Who the engine itself bowls next over, found by stepping a copy."""
    t = copy.deepcopy(s)
    k = len(t["innings"]) - 1
    before = {p: b["balls"] for p, b in t["innings"][k]["bowlers"].items()}
    eng.step_over(t)
    after = t["innings"][k]["bowlers"]
    return next(p for p, b in after.items() if b["balls"] > before.get(p, 0))


@pytest.mark.parametrize("version", VERSIONS)
def test_plan_naming_the_engines_choice_changes_nothing(version: str) -> None:
    eng = engine_for(version)
    for seed in range(12):
        ref, s = _match(eng, seed), _match(eng, seed)
        while ref["phase"] == "live":
            pick = _bowler_of_next_over(eng, ref)
            side = eng.current(s)["bowl"]
            over = eng.current(s)["balls"] // 6
            s["teams"][side]["plan"]["bowl_phases"] = {policy.phase_of(over): [pick]}
            eng.step_over(s, policy.with_bowling_plan(eng, s, {}))
            eng.step_over(ref)
            for t in s["teams"]:
                t["plan"].pop("bowl_phases", None)
            assert _digest(ref) == _digest(s)


@pytest.mark.parametrize("version", VERSIONS)
def test_preferred_bowler_bowls_within_the_rules_and_is_deterministic(version: str) -> None:
    eng = engine_for(version)
    for seed in range(12):
        s = _match(eng, seed)
        side = 1 - s["first"]  # bowls first
        xi = s["teams"][side]["xi"]
        bowlers = [p for p in xi if eng.is_bowler(s["teams"][side]["players"][p])]
        spinner = next((p for p in bowlers if s["teams"][side]["players"][p]["role"] == "Spinner"), bowlers[0])
        s["teams"][side]["plan"]["bowl_phases"] = {"powerplay": [spinner]}
        twin = copy.deepcopy(s)
        policy.play(eng, s)
        policy.play(eng, twin)
        assert _digest(s) == _digest(twin)
        k = next(n for n, i in enumerate(s["innings"], start=1) if i["bowl"] == side)
        assert s["innings"][k - 1]["bowlers"][spinner]["balls"] <= 24  # 4-over cap
        # Bowled over 1 (first choice, eligible at the start). A bowler never bowls consecutive overs, so each
        # change of bowler in the delivery log is a new over.
        seq = [e["bowler"] for e in s["events"] if e.get("type") == "delivery" and e.get("innings") == k]
        overs = [b for n, b in enumerate(seq) if n == 0 or seq[n - 1] != b]
        assert overs[0] == spinner
        assert sum(1 for b in overs[:6] if b == spinner) == 3  # overs 1, 3, 5 of the powerplay


def test_policy_draws_no_randomness(monkeypatch: pytest.MonkeyPatch) -> None:
    eng = engine_for("v3")
    s = _match(eng, 7)
    side = eng.current(s)["bowl"]
    s["teams"][side]["plan"]["bowl_phases"] = {"powerplay": list(s["teams"][side]["xi"])}
    calls = []
    real = eng.random_for
    monkeypatch.setattr(eng, "random_for", lambda *a: calls.append(a) or real(*a))
    policy.with_bowling_plan(eng, s, {})
    assert calls == []
