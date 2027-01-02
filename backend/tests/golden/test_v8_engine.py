"""Engine v8: v7 plus the spec 16 fixes. Frozen results, v7 parity with every v8 switch off, and one check per
change (spin all-rounders, free-hit run outs, captaincy, part-time bowlers, adaptive bowling, Impact off per
competition, the better automatic Impact swap and the Super Over with saved picks)."""
import copy
import hashlib
import itertools
import json
from pathlib import Path

import pytest

from app.engine.v7 import engine as v7
from app.engine.v8 import engine as v8

FIXTURES = Path(__file__).parent / "fixtures" / "v8_golden.json"
SWITCHES_OFF = {"SPIN_BY_TYPE": False, "FREE_HIT_RUN_OUTS": False, "CAPTAINCY": False, "PART_TIMERS": False,
                "ADAPTIVE_BOWLING": False, "BETTER_IMPACT": False, "SUPER_OVER_V2": False,
                "SCORE_OFFSET": v7.SCORE_OFFSET, "WICKET_FACTOR": v7.WICKET_FACTOR, "TAIL_FACTOR": .62}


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
    """v8 state has two new keys (impact_enabled, each team's captain); everything else must match v7."""
    m = copy.deepcopy(m)
    m.pop("impact_enabled", None)
    for t in m["teams"]:
        t.pop("captain", None)
    return m


def test_v8_replays_to_frozen_hashes() -> None:
    data = json.loads(FIXTURES.read_text())
    bad = [f["seed"] for f in data["fixtures"] if _sha(_play(v8, f["seed"])) != f["sha256"]]
    assert not bad, f"v8 behaviour changed for seeds {bad[:10]}"


def test_with_every_switch_off_v8_plays_exactly_like_v7(monkeypatch: pytest.MonkeyPatch) -> None:
    for k, val in SWITCHES_OFF.items():
        monkeypatch.setattr(v8, k, val)
    for seed in range(1, 21):
        assert _sha(_strip(_play(v8, seed))) == _sha(_play(v7, seed)), seed


def test_v8_changes_results() -> None:
    assert sum(_sha(_strip(_play(v8, s))) != _sha(_play(v7, s)) for s in range(1, 21)) >= 18


def _pool(n: int = 200) -> list[dict]:  # type: ignore[type-arg]
    return [p for s in range(n) for p in v8.squad(f"S{s}", s)]


def test_spin_bowling_all_rounders_bowl_as_spinners() -> None:
    spin_ar = [p for p in _pool() if p["role"] == "All-rounder" and v8.bowl_kind(p) == "spin"]
    assert spin_ar, "the squad generator makes spin-bowling all-rounders"
    for p in spin_ar:
        assert v8.kind_of(p) == "spin"
        assert v7.bowl_kind(p) == "spin"  # same player data; v7 only ignored it in the ball model


def test_a_free_hit_can_still_end_in_a_run_out(monkeypatch: pytest.MonkeyPatch) -> None:
    m = v8.new_match("fh", _team(v8, "A", 3), _team(v8, "B", 4), 3)
    i = m["innings"][-1]
    bat, bowl = v8.player(m, 0 if i["bat"] == 0 else 1, i["striker"]), None
    bowl = next(v8.player(m, i["bowl"], x) for x in m["teams"][i["bowl"]]["xi"]
                if v8.is_bowler(v8.player(m, i["bowl"], x)))
    ctx = v8.context(m)
    normal = v8.outcome_weights(m, bat, bowl, "balanced", "balanced", ctx)[6]
    free = v8.outcome_weights(m, bat, bowl, "balanced", "balanced", {**ctx, "free_hit": True})[6]
    assert 0 < free < normal * 0.3  # only the run-out share of wickets is left
    monkeypatch.setattr(v8, "FREE_HIT_RUN_OUTS", False)
    assert v8.outcome_weights(m, bat, bowl, "balanced", "balanced", {**ctx, "free_hit": True})[6] == 0


def test_free_hit_wickets_are_always_run_outs() -> None:
    seen = 0
    for seed in range(1, 3000):
        if seen >= 3:
            break
        m = _play(v8, seed)
        ev = [e for e in m["events"] if e["type"] == "delivery"]
        for prev, e in itertools.pairwise(ev):
            if prev["outcome"] == "no-ball" and e["outcome"] == "W" and e["innings"] == prev["innings"]:
                seen += 1
                assert e["dismissal"] == "run out", (seed, e)
    assert seen >= 1, "no free-hit wicket in the sample: widen the seed range"


def test_the_captain_steadies_the_xi_from_the_snapshot_only() -> None:
    home = _team(v8, "A", 7)
    base = v8.new_match("c0", home, _team(v8, "B", 8), 7)
    xi = base["teams"][0]["xi"]
    steady = max(xi, key=lambda x: base["teams"][0]["players"][x]["composure"])
    m = v8.new_match("c1", {**home, "captain_id": steady}, _team(v8, "B", 8), 7)
    t0, b0 = m["teams"][0], base["teams"][0]
    nudge = v8.captain_nudge(b0["players"][steady])
    assert t0["captain"] == steady and -v8.CAPTAIN_MAX <= nudge <= v8.CAPTAIN_MAX
    for x in xi:
        assert t0["players"][x]["composure"] == max(0, min(99, b0["players"][x]["composure"] + nudge))
    bench = t0["bench"][0]
    assert t0["players"][bench]["composure"] == b0["players"][bench]["composure"]  # bench untouched
    # a captain not in the XI hands over to the vice-captain; neither in the XI means no effect
    vice = xi[1]
    m2 = v8.new_match("c2", {**home, "captain_id": bench, "vice_id": vice}, _team(v8, "B", 8), 7)
    assert m2["teams"][0]["captain"] == vice
    m3 = v8.new_match("c3", {**home, "captain_id": bench}, _team(v8, "B", 8), 7)
    assert m3["teams"][0]["captain"] is None and m3["teams"][0]["players"] == b0["players"]


def test_part_time_bowlers_may_bowl_but_do_not_count_as_frontline() -> None:
    parts = [p for p in _pool() if v8.is_part_timer(p)]
    assert parts and all(p["bowling"] >= v8.PART_TIME_MIN and not v8.is_bowler(p) for p in parts)
    for seed in range(1, 60):
        m = v8.new_match(f"p{seed}", _team(v8, "A", seed), _team(v8, "B", seed + 1), seed)
        side = m["innings"][-1]["bowl"]
        t = m["teams"][side]
        pt = [x for x in t["xi"] if v8.is_part_timer(t["players"][x])]
        if pt:
            assert set(pt) <= set(v8.eligible_bowlers(m))
            break
    else:
        pytest.fail("no XI with a part-timer in 60 seeds")
    # the XI rule is unchanged: five frontline bowlers (a part-timer is not one)
    assert v7.valid_xi.__code__.co_code == v8.valid_xi.__code__.co_code


def test_adaptive_bowling_reads_the_match() -> None:
    m = v8.new_match("a", _team(v8, "A", 5), _team(v8, "B", 6), 5)
    assert v8.auto_bowl(m) == "attack"  # new ball
    i = m["innings"][-1]
    i["balls"] = 60
    assert v8.auto_bowl(m) == "balanced"
    i["balls"] = 17 * 6
    assert v8.auto_bowl(m) == "defend"  # death overs, first innings
    m["innings"][0]["complete"] = True
    m["innings"].append({**copy.deepcopy(i), "balls": 60, "runs": 0})
    m["innings"][0]["runs"] = 150
    assert v8.auto_bowl(m) == "defend"  # 151 to win from 60 balls: make them hit out
    m["innings"][0]["runs"] = 40
    assert v8.auto_bowl(m) == "attack"  # 41 from 60: runs alone will not win it


def test_impact_player_can_be_switched_off_for_a_competition() -> None:
    m = v8.new_match("i", _team(v8, "A", 9), _team(v8, "B", 10), 9, impact=False)
    t = m["teams"][0]
    assert m["impact_enabled"] is False
    with pytest.raises(ValueError, match="off in this competition"):
        v8.impact(m, 0, t["bench"][0], t["xi"][-1])
    t["plan"]["impact"] = "auto"
    assert v8.recommend_impact(m, 0) is None
    v8.play(m)
    assert not any(team["impact_used"] for team in m["teams"])
    assert not any(e["type"] == "impact" for e in m["events"])


def test_the_automatic_impact_swap_waits_for_the_second_innings() -> None:
    swaps = 0
    for seed in range(1, 40):
        m = v8.new_match(f"r{seed}", _team(v8, "A", seed), _team(v8, "B", seed + 1), seed)
        for t in m["teams"]:
            t["plan"]["impact"] = "auto"
        v8.play(m)
        for e in (e for e in m["events"] if e["type"] == "impact"):
            swaps += 1
            before = [d for d in m["events"] if d["type"] == "delivery" and d["seq"] < e["seq"]]
            assert before and all(d["innings"] == 1 for d in before), (seed, e)
    assert swaps >= 10


def _tied(seed: int):  # type: ignore[no-untyped-def]
    """A finished knockout match forced to a tie, ready for the Super Over."""
    m = _play(v8, seed)
    m["innings"][1]["runs"] = m["innings"][0]["runs"]
    m.update(winner=None, reason="Tie", playoff=True, phase="complete")
    return m


def test_super_over_records_every_ball_and_uses_the_saved_picks() -> None:
    m = _tied(11)
    batting_second = 1 - m["first"]  # bats first in the Super Over
    t = m["teams"][batting_second]
    picks = sorted(t["xi"], key=lambda x: t["players"][x]["batting"])[:3]  # deliberately the weakest three
    t["plan"]["super_over"] = {"batters": picks}
    o = m["teams"][1 - batting_second]
    bowler = next(x for x in o["xi"] if v8.is_bowler(o["players"][x]))
    o["plan"]["super_over"] = {"bowler": bowler}
    start = len(m["events"])
    v8.super_over(m)
    so = m["events"][start:]
    assert so and all(e["type"] == "super_over" for e in so)
    assert [e["seq"] for e in so] == list(range(so[0]["seq"], so[0]["seq"] + len(so)))
    first = [e for e in so if e["round"] == 1 and e["side"] == batting_second]
    assert {e["batter"] for e in first} <= set(picks)
    assert {e["bowler"] for e in first} == {bowler}
    assert m["super_overs"] and all(len(r) == 2 for r in m["super_overs"])
    assert m["winner"] is not None or m["phase"] == "needs_replay"


def test_super_over_ignores_picks_that_are_no_longer_legal() -> None:
    m = _tied(12)
    side = 1 - m["first"]
    t = m["teams"][side]
    t["plan"]["super_over"] = {"batters": [t["bench"][0], "nobody"], "bowler": t["bench"][0]}
    bats, _ = v8.super_over_picks(m, side, set(), None)
    assert len(bats) == 3 and set(bats) <= set(t["xi"])
    _, bowler = v8.super_over_picks(m, 1 - side, set(), None)
    assert bowler in m["teams"][side]["xi"]


def test_a_bowler_cannot_bowl_two_super_overs_in_a_row() -> None:
    for seed in range(1, 400):
        m = _tied(seed)
        v8.super_over(m)
        if len(m["super_overs"]) < 2:
            continue
        so = [e for e in m["events"] if e["type"] == "super_over"]
        by = {(e["round"], e["side"]): e["bowler"] for e in so}
        for (rnd, side), b in by.items():
            assert by.get((rnd + 1, side)) != b, (seed, rnd, side)
        return
    pytest.skip("no repeated Super Over in 400 seeds")


def test_a_real_knockout_tie_goes_to_the_v8_super_over() -> None:
    for seed in range(1, 3000):
        m = _play(v8, seed, playoff=True)
        if m["reason"] in ("Super Over", "Unresolved Super Over"):
            assert any(e["type"] == "super_over" for e in m["events"])
            assert m["super_overs"]
            return
    pytest.fail("no knockout tie in 3000 seeds")
