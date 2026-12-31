"""Engine v5 candidate: v4 plus a powerplay-aware adaptive batting default. v3 and v4 stay frozen."""
import hashlib
import json
from pathlib import Path

from app.engine.v4 import engine as v4
from app.engine.v5 import engine as v5

DATA = json.loads((Path(__file__).parent / "fixtures" / "v5_golden.json").read_text())


def _play(eng, seed: int, bat: str = "adaptive"):  # type: ignore[no-untyped-def]
    t = lambda p, s: {"id": p, "name": p, "players": eng.squad(p, s)}
    m = eng.new_match(f"g{seed}", t("A", seed), t("B", seed + 1), seed)
    for team in m["teams"]:
        team["plan"]["bat"] = bat
    eng.play(m)
    return m


def _sha(m: dict) -> str:  # type: ignore[type-arg]
    return hashlib.sha256(json.dumps(m, sort_keys=True, default=str).encode()).hexdigest()


def test_v5_replays_to_frozen_hashes() -> None:
    bad = [f["seed"] for f in DATA["fixtures"] if _sha(_play(v5, f["seed"])) != f["sha256"]]
    assert not bad, f"v5 behaviour changed for seeds {bad[:10]}"


def test_v5_changes_only_adaptive_batting() -> None:
    # explicit batting intents never reach auto_bat, so v4 and v5 are byte-identical there
    same = sum(_sha(_play(v4, s, "balanced")) == _sha(_play(v5, s, "balanced")) for s in range(1, 41))
    diff = sum(_sha(_play(v4, s)) != _sha(_play(v5, s)) for s in range(1, 41))
    assert same == 40
    assert diff > 30


def test_v5_powerplay_attack_rule_is_pinned() -> None:
    assert v5.POWERPLAY_ATTACK_UNTIL == 0.30 == DATA["powerplay_attack_until"]
    assert v5.POWERPLAY_MAX_WICKETS == 2 == DATA["powerplay_max_wickets"]
