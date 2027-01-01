"""Engine v7: v6 plus player specialisations (spec section 7). Frozen results, v6 parity with the feature
switched off, and the rules that turn attributes into specialisations."""
import hashlib
import json
from collections import Counter
from pathlib import Path

import pytest

from app.engine.v6 import engine as v6
from app.engine.v7 import engine as v7

DATA = json.loads((Path(__file__).parent / "fixtures" / "v7_golden.json").read_text())
BAT = {"opener", "powerplay_aggressor", "anchor", "middle_order", "spin_specialist", "pace_specialist",
       "finisher", "keeper_batter"}
BOWL = {"new_ball", "swing", "strike", "fast", "controller", "attacking_spinner", "economical", "death"}
AR = {"batting_all_rounder", "bowling_all_rounder", "pace_bowling_all_rounder", "spin_bowling_all_rounder"}


def _play(eng, seed: int):  # type: ignore[no-untyped-def]
    t = lambda p, s: {"id": p, "name": p, "players": eng.squad(p, s)}
    m = eng.new_match(f"g{seed}", t("A", seed), t("B", seed + 1), seed)
    for team in m["teams"]:
        team["plan"]["bat"] = "adaptive"
    eng.play(m)
    return m


def _sha(m: dict) -> str:  # type: ignore[type-arg]
    return hashlib.sha256(json.dumps(m, sort_keys=True, default=str).encode()).hexdigest()


def _pool(n: int = 300) -> list[dict]:  # type: ignore[type-arg]
    return [p for s in range(n) for p in v7.squad(f"S{s}", s)]


def test_v7_replays_to_frozen_hashes() -> None:
    bad = [f["seed"] for f in DATA["fixtures"] if _sha(_play(v7, f["seed"])) != f["sha256"]]
    assert not bad, f"v7 behaviour changed for seeds {bad[:10]}"


def test_with_specialisations_off_v7_plays_exactly_like_v6(monkeypatch: pytest.MonkeyPatch) -> None:
    # v7 draws no extra random numbers, so the only difference from v6 is the specialisation shift
    monkeypatch.setattr(v7, "SPECIALISATIONS", False)
    for seed in range(1, 21):
        assert _sha(_play(v7, seed)) == _sha(_play(v6, seed)), seed


def test_specialisations_change_results() -> None:
    assert sum(_sha(_play(v7, s)) != _sha(_play(v6, s)) for s in range(1, 21)) >= 18


def test_every_specialisation_is_reachable_and_most_players_have_one() -> None:
    seen: Counter[str] = Counter()
    none = 0
    pool = _pool()
    for p in pool:
        b, w, a = v7.specialisations(p)
        assert set(b) <= BAT and set(w) <= BOWL and set(a) <= AR
        assert len(b) <= 2 and len(w) <= 2
        seen.update(b + w + a)
        none += not (b or w or a)
    assert set(seen) == BAT | BOWL | AR
    assert none / len(pool) < 0.10
    assert max(seen.values()) / len(pool) < 0.25  # no label is so common it means nothing


def test_same_rating_players_can_have_different_jobs() -> None:
    by_rating: dict[tuple[str, int], set[tuple[str, ...]]] = {}
    for p in _pool():
        b, w, _ = v7.specialisations(p)
        by_rating.setdefault((p["role"], p["rating"]), set()).add(tuple(b + w))
    assert any(len(v) >= 3 for (role, _), v in by_rating.items() if role == "Fast bowler")
    assert any(len(v) >= 3 for (role, _), v in by_rating.items() if role == "Middle order")


def test_derivation_is_deterministic_and_uses_only_the_snapshot() -> None:
    p = v7.squad("X", 3)[9]
    again = json.loads(json.dumps(p))
    assert v7.specialisations(p) == v7.specialisations(again)
    assert p == again  # the function never writes into the player


def test_bowling_type_follows_role_and_matches_the_stored_value_when_present() -> None:
    for p in _pool(40):
        st = v7.bowl_style(p)
        if p["role"] == "Fast bowler":
            assert st in v7.PACE_TYPES
        elif p["role"] == "Spinner":
            assert st in v7.SPIN_TYPES
        elif p["role"] == "All-rounder":
            assert st in v7.PACE_TYPES + v7.SPIN_TYPES
        else:
            assert st is None
    assert v7.bowl_style({"id": "x", "role": "Spinner", "bowl_style": "leg_spin"}) == "leg_spin"


def _weights(bat: dict, bowl: dict, over: int) -> list[float]:  # type: ignore[type-arg]
    t = lambda p: {"id": p, "name": p, "players": v7.squad(p, 1)}
    s = v7.new_match("x", t("A"), t("B"), 1)
    s["surface"] = 0
    v7.current(s)["balls"] = over * 6
    return v7.outcome_weights(s, bat, bowl, "balanced", "balanced")  # type: ignore[no-any-return]


def test_effects_apply_only_in_their_situation() -> None:
    pool = _pool(60)
    bat = next(p for p in pool if p["role"] == "Middle order" and not v7.specialisations(p)[0])
    death = next(p for p in pool if "death" in v7.specialisations(p)[1])
    plain = dict(death, id=death["id"])
    runs = lambda w: sum(a * b for a, b in zip(w, [0, 1, 2, 3, 4, 6, 0, 1, 1]))
    saved = v7.BOWL_EFFECTS["death"]
    try:
        with_d = runs(_weights(bat, death, 17)), runs(_weights(bat, death, 3))
        v7.BOWL_EFFECTS["death"] = ("D", {})
        without = runs(_weights(bat, plain, 17)), runs(_weights(bat, plain, 3))
    finally:
        v7.BOWL_EFFECTS["death"] = saved
    assert with_d[0] < without[0] - 0.02  # a death specialist concedes less at the death
    assert with_d[1] == pytest.approx(without[1])  # and gets no help from that in the powerplay


def test_effects_are_small_next_to_rating() -> None:
    # every single shift stays well below what 10 rating points are worth, so no label beats ability
    for _, _, d in v7.BAT_EFFECTS.values():
        assert all(abs(x) <= 0.15 for x in d.values())
    for _, d in v7.BOWL_EFFECTS.values():
        assert all(abs(x) <= 0.15 for x in d.values())
