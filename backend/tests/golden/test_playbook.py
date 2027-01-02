"""Tactical playbooks (policy playbook-v1): golden and regression checks on the pure engine side.

- No playbook: a match plays exactly as before (same state as the engine on its own), so replays and
  in-flight matches are unchanged.
- With a playbook: deterministic for a seed, and the log only ever records actions the rules allow.
- A manager's live command always wins over the playbook for the field it sets.
- Conditions read only the past (no future balls are simulated to decide)."""
import copy
from typing import Any

import pytest

from app.domains.match import playbook, policy
from app.engine.registry import engine_for

VERSION = "v7"


def R(when: str, do: str, at: int | None = None) -> dict[str, Any]:
    return {"when": when, "at": at, "do": do}


FULL = [R("early_wickets", "bat_balanced", 3), R("powerplay", "bat_attack"), R("rrr_high", "bat_attack", 10),
        R("partnership", "bat_attack", 50), R("lower_order", "bat_safe", 7), R("weak_vs_spin", "bowl_spin"),
        R("scoring_fast", "bowl_defend", 10), R("death_reserve", "bowl_reserve", 2), R("impact_bat", "impact", 4),
        R("impact_bowl", "impact", 10)]


def _match(seed: int, rules: list[dict[str, Any]] | None = None, side: int = 0) -> tuple[Any, dict[str, Any]]:
    eng = engine_for(VERSION)
    s: dict[str, Any] = eng.new_match(f"m{seed}", {"id": "h", "name": "h", "players": eng.squad("h", seed)},
                                      {"id": "a", "name": "a", "players": eng.squad("a", seed + 100000)}, f"pb-{seed}")
    if rules is not None:
        s["teams"][side]["plan"]["playbook"] = {"version": playbook.POLICY.version, "id": "p", "name": "Test",
                                                "rules": playbook.validate_rules(rules)}
    return eng, s


@pytest.mark.parametrize("seed", range(8))
def test_no_playbook_is_byte_identical_to_the_engine(seed: int) -> None:
    eng, a = _match(seed)
    _, b = _match(seed)
    eng.play(a)
    policy.play(eng, b)
    assert a == b
    assert "playbook_log" not in b


@pytest.mark.parametrize("seed", range(6))
def test_playbook_is_deterministic_for_a_seed(seed: int) -> None:
    eng, a = _match(seed, FULL)
    _, b = _match(seed, FULL)
    policy.play(eng, a)
    policy.play(eng, b)
    assert a == b
    assert a["phase"] != "live"


def test_playbook_changes_matches_and_logs_only_allowed_actions() -> None:
    changed = 0
    seen: set[str] = set()
    for seed in range(12):
        eng, base = _match(seed)
        policy.play(eng, base)
        _, s = _match(seed, FULL)
        policy.play(eng, s)
        changed += s["innings"] != base["innings"]
        for e in s.get("playbook_log", []):
            assert e["side"] == 0
            rule = FULL[e["rule"]]
            assert (e["when"], e["at"], e["do"]) == (rule["when"], rule["at"], rule["do"])
            assert e["do"] in playbook.TRIGGERS[e["when"]][2]
            side_needed = playbook.TRIGGERS[e["when"]][0]
            batting = s["innings"][e["innings"] - 1]["bat"] == 0
            assert (side_needed == playbook.BAT) == batting
            seen.add(e["when"])
    assert changed >= 10
    assert {"powerplay", "scoring_fast", "weak_vs_spin"} <= seen


def test_rules_in_priority_order_first_match_wins() -> None:
    # 7 down in over 1: both situations hold; the first rule sets the batting intent.
    rules = [R("early_wickets", "bat_safe", 3), R("lower_order", "bat_attack", 7)]
    eng, s = _match(3, rules)
    assert s["innings"][0]["bat"] == 0
    s["innings"][0]["wickets"] = 7
    out, log = playbook.apply(eng, s, {})
    assert out["0"]["intent"] == "safe"
    assert [e["rule"] for e in log] == [0] and log[0]["do"] == "bat_safe"
    rules.reverse()
    s["teams"][0]["plan"]["playbook"]["rules"] = playbook.validate_rules(rules)
    out, log = playbook.apply(eng, s, {})
    assert out["0"]["intent"] == "attack" and log[0]["do"] == "bat_attack"


def test_a_live_command_beats_the_playbook() -> None:
    eng, s = _match(5, [R("powerplay", "bat_attack")])
    bat = str(eng.current(s)["bat"])
    s["teams"][int(bat)]["plan"]["playbook"] = s["teams"][0]["plan"]["playbook"]
    out, log = playbook.apply(eng, s, {bat: {"intent": "safe"}})
    assert out[bat]["intent"] == "safe"  # the manager's choice stands
    assert not [e for e in log if e["do"] == "bat_attack"]
    out, log = playbook.apply(eng, s, {})
    assert out[bat]["intent"] == "attack" and log[0]["do"] == "bat_attack"  # no command: the playbook acts


def test_conditions_do_not_look_ahead() -> None:
    eng, s = _match(7, FULL)
    snap = copy.deepcopy(s)
    for when, (_, ats, _) in playbook.TRIGGERS.items():
        for at in ats or (None,):
            playbook.holds(eng, s, when, at)
    assert s == snap  # reading conditions never changes or advances the match


def test_bowler_choice_is_always_legal() -> None:
    rules = [R("weak_vs_spin", "bowl_spin"), R("death_reserve", "bowl_reserve", 1), R("scoring_fast", "bowl_attack", 9)]
    for seed in range(8):
        eng, s = _match(seed, rules, side=1)  # away bowls first
        policy.play(eng, s)  # an illegal bowler would raise inside the engine
        for e in s.get("playbook_log", []):
            if "bowler" in e:
                assert e["bowler"] in s["teams"][1]["players"]


@pytest.mark.parametrize("bad", [
    [{"when": "nope", "do": "bat_attack"}],
    [R("powerplay", "bowl_spin")],
    [R("early_wickets", "bat_safe", 9)],
    [R("powerplay", "bat_balanced")],  # removed after the balance check: a trap, not a tactic
    [R("early_wickets", "bat_safe", 2)],
    [R("partnership", "bat_balanced", 30)],
    [R("powerplay", "bat_attack", 3)],
    "not a list",
    [R("powerplay", "bat_attack")] * 13,
])
def test_validation_refuses_bad_rules(bad: Any) -> None:
    with pytest.raises(ValueError):
        playbook.validate_rules(bad)
