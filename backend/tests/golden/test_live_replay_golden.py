"""Frozen live-replay fixtures: toss choices and illegal stored commands, on both engine versions.
A changed hash means replay behaviour changed; that needs a new version, never an edited fixture."""
import hashlib
import json
from pathlib import Path

from app.domains.match import live
from app.engine.v3 import engine as e

FIX = json.loads((Path(__file__).parent / "fixtures" / "live_golden.json").read_text())["fixtures"]


def _origin(seed: int) -> dict:  # type: ignore[type-arg]
    t = lambda p, s: {"id": p, "name": p, "players": e.squad(p, s)}
    h, a = t("A", seed), t("B", seed + 1)
    for x in (h, a):
        x["xi"], x["bench"] = e.default_lineup(x["players"])
    return {"home": h, "away": a, "plans": [{"bat": "adaptive", "bowl": "adaptive", "impact": "manual"}] * 2}


def _play(f: dict) -> str:  # type: ignore[type-arg]
    v = f["engine"]
    s = live._build(_origin(f["seed"]), f"t{f['seed']}", f"seed{f['seed']}", False, f["toss"], v)
    k = 0
    while s["phase"] == "live":
        step = {"0": {"bowler": "nobody"}} if f["bad_cmd"] and k % 3 == 0 else {}
        live._apply(s, step, v)
        k += 1
    return hashlib.sha256(json.dumps(s, sort_keys=True, default=str).encode()).hexdigest()


def test_fixture_set_covers_both_engines_toss_choices_and_bad_commands() -> None:
    assert {f["engine"] for f in FIX} == {"v3", "v4"}
    assert {f["toss"] for f in FIX} == {"bat", "field", None}
    assert any(f["bad_cmd"] for f in FIX)


def test_every_live_replay_fixture_matches_its_frozen_hash() -> None:
    bad = [(f["engine"], f["seed"], f["toss"], f["bad_cmd"]) for f in FIX if _play(f) != f["sha256"]]
    assert not bad, f"live replay changed for {bad[:5]}"


def test_an_illegal_stored_command_falls_back_to_the_plan() -> None:
    plain = next(f for f in FIX if f["engine"] == "v3" and f["seed"] == 1 and f["toss"] == "bat" and not f["bad_cmd"])
    bad = next(f for f in FIX if f["engine"] == "v3" and f["seed"] == 1 and f["bad_cmd"])
    assert plain["sha256"] == bad["sha256"]
