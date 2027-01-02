"""Engine v4 candidate: frozen replay fixtures, V3 untouched, and the pinned balance constant."""
import hashlib
import json
from pathlib import Path

from app.engine.v3 import engine as v3
from app.engine.v4 import engine as v4

DATA = json.loads((Path(__file__).parent / "fixtures" / "v4_golden.json").read_text())


def _play(eng, seed: int, defend: bool = False) -> dict:  # type: ignore[no-untyped-def,type-arg]
    t = lambda p, s: {"id": p, "name": p, "players": eng.squad(p, s)}
    m = eng.new_match(f"g{seed}", t("A", seed), t("B", seed + 1), seed)
    if defend:
        m["teams"][0]["plan"]["bowl"] = "defend"
    eng.play(m)
    return m


def _sha(m: dict) -> str:  # type: ignore[type-arg]
    return hashlib.sha256(json.dumps(m, sort_keys=True, default=str).encode()).hexdigest()


def test_v4_replays_to_frozen_hashes() -> None:
    bad = [f["seed"] for f in DATA["fixtures"] if _sha(_play(v4, f["seed"])) != f["sha256"]]
    assert not bad, f"v4 behaviour changed for seeds {bad[:10]}"


def test_balance_constants_are_pinned() -> None:
    assert v4.DEFEND_SCALE == DATA["defend_scale"] == 0.35
    assert v4.DEFEND_WICKET_RELIEF == 1.0


def test_v4_differs_from_v3_only_when_defend_is_used() -> None:
    same = sum(_sha(_play(v3, s)) == _sha(_play(v4, s)) for s in range(1, 41))
    diff = sum(_sha(_play(v3, s, True)) != _sha(_play(v4, s, True)) for s in range(1, 41))
    assert same == 40  # adaptive play is byte-identical, so existing behaviour is preserved
    assert diff > 30
