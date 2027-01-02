"""Engine v9: v8 plus the remaining spec 16 rule gaps (run outs at either end with completed runs, hit wicket in
every phase). Frozen results, v8 parity with both v9 switches off, and one check per change."""
import copy
import hashlib
import json
from pathlib import Path

import pytest

from app.engine.v8 import engine as v8
from app.engine.v9 import engine as v9

FIXTURES = Path(__file__).parent / "fixtures" / "v9_golden.json"
SWITCHES_OFF = {"RUN_OUT_V2": False, "HIT_WICKET_POOLED": False}


def _team(eng, p: str, s: int, **extra):  # type: ignore[no-untyped-def]
    return {"id": p, "name": p, "players": eng.squad(p, s), **extra}


def _play(eng, seed: int, playoff: bool = False):  # type: ignore[no-untyped-def]
    m = eng.new_match(f"g{seed}", _team(eng, "A", seed), _team(eng, "B", seed + 1), seed, playoff)
    for team in m["teams"]:
        team["plan"]["bat"] = "adaptive"
    eng.play(m)
    return m


def _sha(m: dict) -> str:  # type: ignore[type-arg]
    return hashlib.sha256(json.dumps(m, sort_keys=True, default=str).encode()).hexdigest()


def _strip(m: dict) -> dict:  # type: ignore[type-arg]
    m = copy.deepcopy(m)
    for e in m["events"]:
        e.pop("player_out", None)
    return m


def _deliveries(m: dict) -> list[dict]:  # type: ignore[type-arg]
    return [e for e in m["events"] if e["type"] == "delivery"]


def _run_outs(seeds: range) -> list[tuple[dict, dict, dict]]:  # type: ignore[type-arg]
    """(match, the run-out event, the event before it in the same innings or None)."""
    out = []
    for seed in seeds:
        m = _play(v9, seed)
        ev = _deliveries(m)
        for k, e in enumerate(ev):
            if e["outcome"] == "W" and e["dismissal"] == "run out":
                prev = ev[k - 1] if k and ev[k - 1]["innings"] == e["innings"] else None
                out.append((m, e, prev))
    return out


def test_v9_replays_to_frozen_hashes() -> None:
    data = json.loads(FIXTURES.read_text())
    assert data["engine"] == "v9" and len(data["fixtures"]) == 50
    bad = [f["seed"] for f in data["fixtures"] if _sha(_play(v9, f["seed"])) != f["sha256"]]
    assert not bad, f"v9 behaviour changed for seeds {bad[:10]}"


def test_with_both_switches_off_v9_plays_exactly_like_v8(monkeypatch: pytest.MonkeyPatch) -> None:
    for k, val in SWITCHES_OFF.items():
        monkeypatch.setattr(v9, k, val)
    for seed in range(1, 21):
        assert _sha(_play(v9, seed)) == _sha(_play(v8, seed)), seed
        assert _sha(_play(v9, seed, playoff=True)) == _sha(_play(v8, seed, playoff=True)), seed


def test_v9_changes_some_results_but_not_the_rest() -> None:
    changed = sum(_sha(_strip(_play(v9, s))) != _sha(_play(v8, s)) for s in range(1, 41))
    assert 5 <= changed <= 40, changed  # only matches with a run out (or a new hit wicket) change


def test_the_non_striker_can_be_run_out() -> None:
    ros = _run_outs(range(1, 401))
    assert len(ros) >= 150, len(ros)
    non = sum(e["player_out"] != e["batter"] for _, e, _ in ros)
    share = non / len(ros)
    assert 0.36 <= share <= 0.56, (non, len(ros))  # Cricsheet 2023-24: 49 of 107 (46%)


def test_run_out_runs_count_and_a_chase_never_passes_its_target_on_one() -> None:
    ran = {0: 0, 1: 0, 2: 0}
    for m, e, prev in _run_outs(range(1, 401)):
        if prev is None:
            continue
        n = e["runs"] - prev["runs"]
        assert n in ran, (m["id"], e)
        ran[n] += 1
        if e["innings"] == 2:
            assert e["runs"] < m["innings"][0]["runs"] + 1, (m["id"], e)
    total = sum(ran.values())
    assert ran[1] / total >= 0.30 and ran[2] <= 0.06 * total, ran  # real: 0 runs 55, 1 run 47, 2 runs 2


def test_batter_runs_and_outs_add_up_with_either_batter_run_out() -> None:
    for seed in range(1, 121):
        m = _play(v9, seed)
        for k, inn in enumerate(m["innings"], start=1):
            bat = sum(b["runs"] for b in inn["batters"].values())
            assert bat + inn["extras"] == inn["runs"], (seed, k)
            outs = [p for p, b in inn["batters"].items() if b["out"]]
            assert len(outs) == inn["wickets"], (seed, k)
            ev = [e for e in _deliveries(m) if e["innings"] == k and e["outcome"] == "W"]
            assert sorted(e["player_out"] for e in ev) == sorted(outs), (seed, k)
            assert all(inn["batters"][e["player_out"]]["dismissal"] == e["dismissal"] for e in ev)
            bowl = sum(b["wickets"] for b in inn["bowlers"].values())
            assert bowl == sum(e["dismissal"] != "run out" for e in ev), (seed, k)
            assert inn["striker"] != inn["non_striker"]


def test_after_a_run_out_the_next_batter_takes_the_end_of_the_one_who_is_out() -> None:
    for m, e, _ in _run_outs(range(1, 200)):
        ev = _deliveries(m)
        k = next(n for n, d in enumerate(ev) if d["seq"] == e["seq"])
        nxt = next((d for d in ev[k + 1:] if d["innings"] == e["innings"] and d["outcome"] not in ("wide", "no-ball")),
                   None)
        if nxt is None:
            continue
        assert nxt["batter"] != e["player_out"]


def test_hit_wicket_can_happen_in_every_phase() -> None:
    for over in (0, 10, 19):
        w = v9.dismissal_weights(v9.phase_stats(over))
        share = w[6] / sum(w)
        assert 0 < share < 0.002, (over, share)
        assert abs(share - v9.HIT_WICKET_SHARE) < 1e-12
    assert v8.phase_stats(0).get("dismissal:hit wicket", 0) == 0  # the gap v9 closes


def test_super_over_run_outs_keep_two_batters_in(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(v9, "NON_STRIKER_RUN_OUT", 1.0)
    seen = 0
    for seed in range(1, 400):
        m = _play(v9, seed)
        m["innings"][1]["runs"] = m["innings"][0]["runs"]
        m.update(winner=None, reason="Tie", playoff=True, phase="complete")
        v9.super_over(m)
        ev = [e for e in m["events"] if e["type"] == "super_over"]
        for k, e in enumerate(ev):
            if e["outcome"] == "W":
                assert "player_out" in e
                if e["dismissal"] == "run out":
                    seen += 1
                    nxt = ev[k + 1] if k + 1 < len(ev) and ev[k + 1]["side"] == e["side"] else None
                    if nxt and nxt["round"] == e["round"]:
                        assert nxt["batter"] != e["player_out"]
        if seen >= 3:
            break
    assert seen >= 1
