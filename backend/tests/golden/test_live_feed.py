"""The public live feed is a pure read of the replayed state: it must reconcile with the engine's own totals,
describe every delivery exactly once, stay deterministic, never carry either side's approach or the seed,
and never depend on overs not yet played."""
import json
from typing import Any

import pytest

from app.domains.match import feed, live
from app.engine.registry import ENGINES
from tests.golden.test_live_snapshots import _origin, _step

CLUBS = ("club-home", "club-away")


def _states(v: str, seed: int = 7, toss: str | None = "bat") -> list[dict[str, Any]]:
    s = live._build(_origin(v, seed), "m1", "seed-secret-xyz", False, toss, v)
    out = [json.loads(json.dumps(s, default=str))]
    while s["phase"] == "live":
        live._apply(s, _step(len(out) - 1), v)
        out.append(json.loads(json.dumps(s, default=str)))
    return out


def _deliveries(s: dict[str, Any]) -> list[dict[str, Any]]:
    return [e for e in s.get("events") or [] if e["type"] == "delivery"]


@pytest.mark.parametrize("v", sorted(ENGINES))
def test_scoreboard_reconciles_and_every_ball_is_described_once(v: str) -> None:
    states = _states(v)
    for s in states[1:]:
        f = feed.public(s, "m1", CLUBS, live=s["phase"] == "live")
        for k, i in enumerate(s["innings"]):
            b = f["scoreboard"]["innings"][k]
            assert (b["runs"], b["wickets"], b["balls"]) == (i["runs"], i["wickets"], i["balls"])
            assert b["batting_club_id"] == CLUBS[i["bat"]]
        d = _deliveries(s)
        assert [c["seq"] for c in f["commentary"]] == [e["seq"] for e in d][-feed.MAX_COMMENTARY:]
        assert f["last_seq"] == (d[-1]["seq"] if d else 0)
    last = feed.public(states[-1], "m1", CLUBS, live=False)
    # per-innings totals rebuilt from the balls match the engine's scorecard
    for k, i in enumerate(states[-1]["innings"]):
        inn_balls = [c for c in last["commentary"] if c["innings"] == k + 1]
        if inn_balls:
            assert inn_balls[-1]["score"] == f"{i['runs']}/{i['wickets']}"


@pytest.mark.parametrize("v", sorted(ENGINES))
def test_crease_and_bowler_match_engine_figures(v: str) -> None:
    for s in _states(v)[1:]:
        if s["phase"] != "live":
            continue
        f = feed.public(s, "m1", CLUBS, live=True)
        cur = s["innings"][-1]
        for c in f["crease"]:
            eng = cur["batters"].get(c["id"])
            if eng is not None:
                assert (c["runs"], c["balls"]) == (eng["runs"], eng["balls"]), (v, c)
        if f["bowler"] is not None:
            eng = cur["bowlers"][f["bowler"]["id"]]
            assert (f["bowler"]["runs"], f["bowler"]["wickets"]) == (eng["runs"], eng["wickets"]), v
            assert f["bowler"]["overs"] == feed.overs(eng["balls"])
        assert [c["on_strike"] for c in f["crease"]].count(True) <= 1


@pytest.mark.parametrize("v", sorted(ENGINES))
def test_no_tactics_or_seed_ever_leaves_the_feed(v: str) -> None:
    for s in _states(v)[1::3]:
        blob = json.dumps(feed.public(s, "m1", CLUBS, live=True)).lower()
        for banned in ("intent", "seed-secret", "attack", "defend", "balanced", "adaptive", "plan"):
            assert banned not in blob, (v, banned)


def test_rates_and_chase_equation() -> None:
    states = _states("v8")
    chase = next(s for s in states if len(s["innings"]) == 2 and s["innings"][1]["balls"] >= 30
                 and s["phase"] == "live")
    f = feed.public(chase, "m1", CLUBS, live=True)["scoreboard"]
    first, cur = chase["innings"]
    assert f["target"] == first["runs"] + 1
    assert f["runs_needed"] == max(0, first["runs"] + 1 - cur["runs"])
    assert f["balls_left"] == 120 - cur["balls"]
    assert f["run_rate"] == round(cur["runs"] * 6 / cur["balls"], 2)
    assert f["required_rate"] == round(f["runs_needed"] * 6 / f["balls_left"], 2)
    one = feed.public(states[3], "m1", CLUBS, live=True)["scoreboard"]
    assert one["target"] is None and one["required_rate"] is None


def test_deterministic_and_since_filter() -> None:
    s = _states("v6")[12]
    a, b = feed.public(s, "m1", CLUBS, live=True), feed.public(s, "m1", CLUBS, live=True)
    assert a == b
    cut = a["commentary"][-7]["seq"]
    tail = feed.public(s, "m1", CLUBS, live=True, since=cut)["commentary"]
    assert [c["seq"] for c in tail] == [c["seq"] for c in a["commentary"] if c["seq"] > cut]
    assert feed.public(s, "m1", CLUBS, live=True, since=a["last_seq"])["commentary"] == []


def test_a_past_over_never_changes_when_later_overs_are_played() -> None:
    """The feed at over N is a prefix of the feed at over N+k: no text depends on what happens next."""
    states = _states("v7")
    early = feed.public(states[6], "m1", CLUBS, live=True)
    late = feed.public(states[-1], "m1", CLUBS, live=False)
    by_seq = {c["seq"]: c for c in late["commentary"]}
    for c in early["commentary"]:
        assert by_seq[c["seq"]] == c


def test_timeline_has_wickets_boundaries_milestones_and_the_break() -> None:
    states = _states("v5", seed=21)
    f = feed.public(states[-1], "m1", CLUBS, live=False)
    kinds = {x["kind"] for x in f["timeline"]}
    assert {"wicket", "innings_break"} <= kinds
    assert kinds & {"four", "six"}
    assert "milestone" in kinds
    wickets = sum(1 for x in f["timeline"] if x["kind"] == "wicket")
    assert wickets == sum(i["wickets"] for i in states[-1]["innings"])
    assert [x["seq"] for x in f["timeline"]] == sorted(x["seq"] for x in f["timeline"])


def test_alerts_are_capped_and_side_specific() -> None:
    states = _states("v8")
    s = next(x for x in states if len(x["innings"]) == 2 and x["innings"][1]["balls"] >= 90
             and x["phase"] == "live")
    bat = s["innings"][1]["bat"]
    a_bat = feed.alerts(s, bat, 16, impact_open=True, bowlers_left={})
    a_bowl = feed.alerts(s, 1 - bat, 16, impact_open=False, bowlers_left={"x": 1})
    assert len(a_bat) <= 3 and len(a_bowl) <= 3
    assert all(a["kind"] != "death" for a in a_bat)
    for a in a_bat + a_bowl:
        assert set(a) == {"kind", "level", "text"}
        assert "intent" not in a["text"].lower()
