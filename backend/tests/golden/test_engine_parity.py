"""The production engine port must be behaviourally identical to the frozen V3 reference."""
import hashlib
import importlib.util
import json
from pathlib import Path

from app.engine.v3 import engine as prod

REF = Path(__file__).resolve().parents[3] / "reference" / "cricket-manager"


def _load_reference():  # type: ignore[no-untyped-def]
    spec = importlib.util.spec_from_file_location("ref_engine", REF / "engine.py")
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


ref = _load_reference()


def test_source_is_byte_identical() -> None:
    a = (Path(prod.__file__)).read_bytes()
    b = (REF / "engine.py").read_bytes()
    assert hashlib.sha256(a).hexdigest() == hashlib.sha256(b).hexdigest()


def _team(mod, prefix: str, seed: int):  # type: ignore[no-untyped-def]
    return {"id": prefix, "name": prefix, "players": mod.squad(prefix, seed)}


def _digest(state: dict) -> str:  # type: ignore[type-arg]
    return hashlib.sha256(json.dumps(state, sort_keys=True, default=str).encode()).hexdigest()


def test_full_match_replay_parity_many_seeds() -> None:
    for seed in range(300):
        results = []
        for mod in (ref, prod):
            m = mod.new_match(f"m{seed}", _team(mod, "A", seed), _team(mod, "B", seed + 1), seed)
            mod.play(m)
            results.append(_digest(m))
        assert results[0] == results[1], f"divergence at seed {seed}"


def test_play_is_deterministic_across_runs() -> None:
    def run() -> str:
        m = prod.new_match("x", _team(prod, "A", 7), _team(prod, "B", 8), 99)
        prod.play(m)
        return _digest(m)

    assert run() == run()


def test_scorecard_invariants() -> None:
    for seed in range(200):
        m = prod.new_match(f"i{seed}", _team(prod, "A", seed), _team(prod, "B", seed + 5), seed)
        prod.play(m)
        for inn in m["innings"]:
            bat = sum(b["runs"] for b in inn["batters"].values())
            assert bat + inn["extras"] == inn["runs"]
            assert inn["balls"] <= 120 and inn["wickets"] <= 10
            assert all(bw["balls"] <= 24 for bw in inn["bowlers"].values())
