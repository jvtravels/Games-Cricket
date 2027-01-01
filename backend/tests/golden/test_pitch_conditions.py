"""Assigning a published pitch before kick-off must not change the engine: a match played on an assigned pitch is
ball-for-ball identical to the same engine having drawn that pitch itself, for every engine version. The weights,
the toss rule and every other random stream are untouched."""
import hashlib
import json
import random
from collections import Counter
from types import ModuleType
from typing import Any

import pytest

from app.domains.match.conditions import PITCHES, RULES, apply_pitch, choose_pitch
from app.engine.registry import ENGINES


def _team(mod: ModuleType, prefix: str, seed: int) -> dict[str, Any]:
    return {"id": prefix, "name": prefix, "players": mod.squad(prefix, seed)}


def _digest(state: dict[str, Any]) -> str:
    return hashlib.sha256(json.dumps(state, sort_keys=True, default=str).encode()).hexdigest()


def _drawn(mod: ModuleType, seed: int, pitch: str, monkeypatch: pytest.MonkeyPatch) -> dict[str, Any]:
    """Ground truth: the unmodified engine, whose own pitch draw happens to land on `pitch`."""
    real = mod.random_for

    class Fixed:
        def choice(self, _options: list[str]) -> str:
            return pitch

    with monkeypatch.context() as m:
        m.setattr(mod, "random_for", lambda s, key: Fixed() if key == "pitch" else real(s, key))
        s = mod.new_match(f"m{seed}", _team(mod, "A", seed), _team(mod, "B", seed + 1), seed)
    mod.play(s)
    return s


@pytest.mark.parametrize("version", sorted(ENGINES))
def test_assigned_pitch_equals_the_engine_drawing_it(version: str, monkeypatch: pytest.MonkeyPatch) -> None:
    mod = ENGINES[version]
    for seed in range(40):
        for pitch in PITCHES:
            s = mod.new_match(f"m{seed}", _team(mod, "A", seed), _team(mod, "B", seed + 1), seed)
            apply_pitch(mod, s, pitch)
            mod.play(s)
            assert _digest(s) == _digest(_drawn(mod, seed, pitch, monkeypatch)), (version, seed, pitch)


@pytest.mark.parametrize("version", sorted(ENGINES))
def test_no_assigned_pitch_is_a_no_op(version: str) -> None:
    mod = ENGINES[version]
    for seed in range(20):
        a = mod.new_match("x", _team(mod, "A", seed), _team(mod, "B", seed + 1), seed)
        b = mod.new_match("x", _team(mod, "A", seed), _team(mod, "B", seed + 1), seed)
        apply_pitch(mod, b, None)
        apply_pitch(mod, b, b["pitch"])
        mod.play(a)
        mod.play(b)
        assert _digest(a) == _digest(b)


def test_published_toss_rule_holds_on_assigned_pitches() -> None:
    mod = ENGINES["v7"]
    for seed in range(60):
        for pitch in PITCHES:
            s = mod.new_match("x", _team(mod, "A", seed), _team(mod, "B", seed + 1), seed)
            apply_pitch(mod, s, pitch)
            bats_first = s["innings"][0]["bat"]
            assert s["first"] == bats_first
            assert (bats_first == s["toss"]) == (pitch == "spin")  # spin: winner bats; otherwise winner fields


def test_unknown_pitch_is_refused() -> None:
    mod = ENGINES["v7"]
    s = mod.new_match("x", _team(mod, "A", 1), _team(mod, "B", 2), 1)
    with pytest.raises(ValueError):
        apply_pitch(mod, s, "grass")


def test_choose_pitch_prefers_what_both_clubs_have_had_least() -> None:
    home = Counter({"pace": 2, "spin": 1, "balanced": 1})
    away = Counter({"pace": 1, "spin": 2, "balanced": 0})
    assert choose_pitch(home, away, Counter(), random.Random(1)) == "balanced"


def test_round_robin_assignment_is_balanced_per_club_and_overall() -> None:
    """Many clubs, several overlapping competitions: every club ends with an even spread of all three pitches."""
    rng = random.Random(7)
    clubs = [f"c{i}" for i in range(24)]
    per: dict[str, Counter[str]] = {c: Counter() for c in clubs}
    total: Counter[str] = Counter()
    for _comp in range(6):
        group = rng.sample(clubs, 8)
        for i, h in enumerate(group):
            for a in group[i + 1:]:
                p = choose_pitch(per[h], per[a], total, rng)
                per[h][p] += 1
                per[a][p] += 1
                total[p] += 1
    for c, cnt in per.items():
        if sum(cnt.values()) >= 6:
            assert max(cnt[p] for p in PITCHES) - min(cnt[p] for p in PITCHES) <= 2, (c, cnt)
    n = sum(total.values())
    for p in PITCHES:
        assert abs(total[p] / n - 1 / 3) < 0.05, total


def test_rules_cover_every_pitch_and_the_toss() -> None:
    assert [p["key"] for p in RULES["pitches"]] == list(PITCHES)
    for p in RULES["pitches"]:
        assert p["name"] and p["summary"] and p["effects"]
        assert "recommended_variant" not in p  # rules describe the engine, never what to pick
        assert not any("in the xi" in e.lower() or "makes the most" in e.lower() for e in p["effects"])
    text = " ".join(RULES["toss"]).lower()
    assert "once" in text and "15" in text and "bat" in text and "field" in text
