"""Frozen V3 replay fixtures. Each fixture is (seed -> sha256 of the canonical final match state). A changed hash
means engine behaviour changed: that needs a new engine version, never an edited fixture."""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

from app.engine.v3 import engine as eng

FIX = json.loads((Path(__file__).parent / "fixtures" / "v3_golden.json").read_text())["fixtures"]


def _play(seed: int) -> dict:  # type: ignore[type-arg]
    t = lambda p, s: {"id": p, "name": p, "players": eng.squad(p, s)}
    m = eng.new_match(f"g{seed}", t("A", seed), t("B", seed + 1), seed)
    eng.play(m)
    return m


def _sha(m: dict) -> str:  # type: ignore[type-arg]
    return hashlib.sha256(json.dumps(m, sort_keys=True, default=str).encode()).hexdigest()


def test_at_least_100_fixtures_covering_the_required_cases() -> None:
    assert len(FIX) >= 100
    seen = {t for f in FIX for t in f["tags"]}
    assert {"early_chase", "tie", "all_out", "wide_or_no_ball", "chase_fail"} <= seen


def test_every_fixture_replays_to_its_frozen_hash() -> None:
    bad = [f["seed"] for f in FIX if _sha(_play(f["seed"])) not in [f["sha256"], *f.get("alt_sha256", [])]]
    assert not bad, f"engine behaviour changed for seeds {bad[:10]}"


def test_replay_in_a_fresh_process_matches() -> None:
    sample = FIX[::10]
    code = (
        "import hashlib,json,sys\n"
        "from app.engine.v3 import engine as e\n"
        "out={}\n"
        "for s in json.loads(sys.argv[1]):\n"
        "    t=lambda p,x:{'id':p,'name':p,'players':e.squad(p,x)}\n"
        "    m=e.new_match(f'g{s}',t('A',s),t('B',s+1),s); e.play(m)\n"
        "    out[s]=hashlib.sha256(json.dumps(m,sort_keys=True,default=str).encode()).hexdigest()\n"
        "print(json.dumps(out))\n"
    )
    r = subprocess.run([sys.executable, "-c", code, json.dumps([f["seed"] for f in sample])],
                       capture_output=True, text=True, check=True, cwd=Path(__file__).parents[2],
                       env={"PYTHONPATH": ".", "PYTHONHASHSEED": "random"})
    got = json.loads(r.stdout)
    assert all(got[str(f["seed"])] == f["sha256"] for f in sample)
