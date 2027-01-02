"""Over-boundary snapshots are a pure optimisation: resuming from any snapshot must give exactly the state a
full replay from ball one gives, for every engine version the registry supports, every toss choice and
stored commands that are legal, illegal (plan fallback) or absent."""
import json
from typing import Any

import pytest

from app.domains.match import live
from app.domains.match.snapshots import SnapshotCache, chain_keys
from app.engine.registry import ENGINES, engine_for


def _origin(v: str, seed: int) -> dict[str, Any]:
    e = engine_for(v)
    t = lambda p, s: {"id": p, "name": p, "players": e.squad(p, s)}
    h, a = t("A", seed), t("B", seed + 1)
    for x in (h, a):
        x["xi"], x["bench"] = e.default_lineup(x["players"])
    return {"home": h, "away": a, "plans": [{"bat": "adaptive", "bowl": "adaptive", "impact": "manual"}] * 2}


def _step(k: int) -> dict[str, Any]:
    return [{"0": {"intent": "attack"}}, {"1": {"intent": "safe"}}, {"0": {"bowler": "nobody"}},
            {}, {"0": {"intent": "defend"}, "1": {"intent": "balanced"}}][k % 5]


def _canon(s: dict[str, Any]) -> str:
    return json.dumps(s, sort_keys=True, default=str)


def _reference(v: str, origin: dict[str, Any], toss: str | None,
               mid: str = "m1") -> tuple[list[dict[str, Any]], list[str]]:
    """Full replay, one over at a time from ball one: the canonical state after every over boundary."""
    s = live._build(origin, mid, "seed-x", False, toss, v)
    steps: list[dict[str, Any]] = []
    states = [_canon(s)]
    while s["phase"] == "live":
        steps.append(_step(len(steps)))
        live._apply(s, steps[-1], v)
        states.append(_canon(s))
    return steps, states


def test_registry_covers_v3_to_v9() -> None:
    assert set(ENGINES) == {"v3", "v4", "v5", "v6", "v7", "v8", "v9"}


@pytest.mark.parametrize("toss", ["bat", "field", None])
@pytest.mark.parametrize("v", sorted(ENGINES))
def test_snapshot_resume_equals_full_replay_at_every_over(v: str, toss: str | None) -> None:
    origin = _origin(v, 7)
    steps, ref = _reference(v, origin, toss)
    assert len(steps) >= 20
    cache = SnapshotCache(max_entries=64, max_bytes=64 * 2**20)
    for k in range(len(steps) + 1):  # each poll resumes from the previous poll's snapshot
        got = live.rebuild(origin, "m1", "seed-x", False, toss, v, steps[:k], cache=cache)
        assert _canon(got) == ref[k], (v, toss, k)
    assert cache.hits >= len(steps) - 1  # every poll after the first over resumed from a snapshot
    # a cold rebuild (no cache at all) is the plain full replay
    assert _canon(live.rebuild(origin, "m1", "seed-x", False, toss, v, steps, cache=None)) == ref[-1]


@pytest.mark.parametrize("v", sorted(ENGINES))
def test_resume_from_a_distant_snapshot_and_mutation_safety(v: str) -> None:
    origin = _origin(v, 11)
    steps, ref = _reference(v, origin, "bat", "m2")
    cache = SnapshotCache(max_entries=8, max_bytes=64 * 2**20)
    mid = live.rebuild(origin, "m2", "seed-x", False, "bat", v, steps[:5], cache=cache)
    mid["innings"].clear()  # a caller mutating its copy must not poison the snapshot
    full = live.rebuild(origin, "m2", "seed-x", False, "bat", v, steps, cache=cache)
    assert _canon(full) == ref[-1]
    assert _canon(live.rebuild(origin, "m2", "seed-x", False, "bat", v, steps[:5], cache=cache)) == ref[5]


def test_a_different_command_history_never_reuses_a_snapshot() -> None:
    v = "v3"
    origin = _origin(v, 3)
    steps, _ = _reference(v, origin, None)
    cache = SnapshotCache(max_entries=64, max_bytes=64 * 2**20)
    live.rebuild(origin, "m3", "seed-x", False, None, v, steps[:10], cache=cache)
    alt = [dict(x) for x in steps[:10]]
    alt[4] = {"1": {"intent": "attack"}}
    got = live.rebuild(origin, "m3", "seed-x", False, None, v, alt, cache=cache)
    assert _canon(got) == _canon(live.rebuild(origin, "m3", "seed-x", False, None, v, alt, cache=None))
    # a different seed, toss or engine version is a different key too
    base = chain_keys("m3", v, "seed-x", False, None, steps[:3])
    assert base[-1] != chain_keys("m3", v, "seed-y", False, None, steps[:3])[-1]
    assert base[-1] != chain_keys("m3", v, "seed-x", False, "bat", steps[:3])[-1]
    assert base[-1] != chain_keys("m3", "v4", "seed-x", False, None, steps[:3])[-1]
    assert base[-1] != chain_keys("m3", v, "seed-x", True, None, steps[:3])[-1]
    assert len(base) == 4


def test_keys_never_contain_the_seed() -> None:
    keys = chain_keys("m4", "v3", "very-secret-seed", False, None, [{}])
    assert "very-secret-seed" not in repr(keys)


def test_cache_is_bounded_by_entries_and_bytes() -> None:
    c = SnapshotCache(max_entries=3, max_bytes=10**9)
    for i in range(10):
        c.put(("m", "v3", i, "d"), {"i": i})
    assert len(c) == 3 and c.get(("m", "v3", 0, "d")) is None and c.get(("m", "v3", 9, "d")) == {"i": 9}
    small = SnapshotCache(max_entries=100, max_bytes=200)
    for i in range(50):
        small.put(("m", "v3", i, "d"), {"pad": "x" * 60, "i": i})
    assert small.nbytes <= 200 and 0 < len(small) < 50
    small.put(("m", "v3", 99, "d"), {"pad": "x" * 1000})  # larger than the whole budget: not stored
    assert small.get(("m", "v3", 99, "d")) is None and small.nbytes <= 200
    small.clear()
    assert len(small) == 0 and small.nbytes == 0
