"""The live engine's scores stay close to real T20 cricket (spec 16: balanced randomness, valid scoring).

Bands are wide on purpose: squads here are generated, not real teams, so spreads differ. The reference is the
engine's own calibration file (Cricsheet IPL, aggregate only). Measured on 600 matches, 2027-01-02:
  sim  mean 193.8 sd 39.1 wickets 7.06 all-out 0.160 200+ 0.437 chase 0.508 sixes 18.2 fours 33.4 extras 16.3
  real mean 186.5 sd 34.8 wickets 6.29 all-out 0.064 200+ 0.348 chase 0.482 sixes 16.4 fours 30.0 extras 18.0
The all-out rate is the largest gap (about 2.5x real); it is a calibration item for a future engine version, and
the band below stops it getting worse.
"""
import json
import pathlib
import statistics

from app.engine.v7 import engine as e7

BASE = json.loads((pathlib.Path(e7.__file__).parent / "cricket-baseline.json").read_text())["training"]
MATCHES = 600


def _season(eng=e7) -> dict[str, float]:  # type: ignore[no-untyped-def]
    first, wickets, all_out, chases, decided, sixes, fours, extras = [], [], 0, 0, 0, 0, 0, 0
    for s in range(MATCHES):
        m = eng.new_match(f"d{s}", {"id": "A", "name": "A", "players": eng.squad("A", s)},
                          {"id": "B", "name": "B", "players": eng.squad("B", s + 9)}, 90_000 + s)
        eng.play(m)
        a, b = m["innings"]
        first.append(a["runs"])
        wickets.append(a["wickets"])
        all_out += a["wickets"] == 10
        if a["runs"] != b["runs"]:
            decided += 1
            chases += b["runs"] > a["runs"]
        for inn in m["innings"]:
            extras += inn["extras"]
            sixes += sum(x["sixes"] for x in inn["batters"].values())
            fours += sum(x["fours"] for x in inn["batters"].values())
    return {"mean": statistics.mean(first), "sd": statistics.pstdev(first), "wickets": statistics.mean(wickets),
            "all_out": all_out / MATCHES, "chase": chases / decided, "sixes": sixes / MATCHES,
            "fours": fours / MATCHES, "extras": extras / MATCHES}


def test_v7_scores_look_like_real_t20() -> None:
    r = _season()
    assert abs(r["mean"] - BASE["first_mean"]) <= 12, r
    assert 25 <= r["sd"] <= 50, r
    assert abs(r["wickets"] - BASE["first_wickets"]) <= 1.2, r
    assert r["all_out"] <= 0.20, r
    assert 0.42 <= r["chase"] <= 0.58, r  # batting first or second is not a built-in advantage
    assert abs(r["sixes"] - BASE["sixes_per_match"]) <= 5, r
    assert abs(r["fours"] - BASE["fours_per_match"]) <= 6, r
    assert abs(r["extras"] - BASE["extras_per_match"]) <= 5, r


def test_v8_closes_the_all_out_gap() -> None:
    """Engine v8 refits the wicket calibration (spec 16). Tighter gates than v7: all out at most 10% of first
    innings (v7 16%, real 6.4%) and the first-innings mean within 8 runs of the real 186.5."""
    from app.engine.v8 import engine as e8
    r = _season(e8)
    assert abs(r["mean"] - BASE["first_mean"]) <= 8, r
    assert 25 <= r["sd"] <= 50, r
    assert abs(r["wickets"] - BASE["first_wickets"]) <= 1.0, r
    assert r["all_out"] <= 0.10, r
    assert 0.42 <= r["chase"] <= 0.58, r
    assert abs(r["sixes"] - BASE["sixes_per_match"]) <= 5, r
    assert abs(r["fours"] - BASE["fours_per_match"]) <= 6, r
    assert abs(r["extras"] - BASE["extras_per_match"]) <= 5, r


def test_v9_keeps_the_v8_realism_gates() -> None:
    """Engine v9 (run outs at either end with completed runs, hit wicket in every phase) must not move league-wide
    scoring: the same gates as v8. Measured 2027-01-02, 600 matches: mean 188.3 (v8 188.2), all out 7.8% (v8 7.5%)."""
    from app.engine.v9 import engine as e9
    r = _season(e9)
    assert abs(r["mean"] - BASE["first_mean"]) <= 8, r
    assert 25 <= r["sd"] <= 50, r
    assert abs(r["wickets"] - BASE["first_wickets"]) <= 1.0, r
    assert r["all_out"] <= 0.10, r
    assert 0.42 <= r["chase"] <= 0.58, r
    assert abs(r["sixes"] - BASE["sixes_per_match"]) <= 5, r
    assert abs(r["fours"] - BASE["fours_per_match"]) <= 6, r
    assert abs(r["extras"] - BASE["extras_per_match"]) <= 5, r
