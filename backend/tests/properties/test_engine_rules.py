"""Cricket rules every registered engine must keep (spec 16), checked on many real simulated matches.

These are scorecard invariants, not balance numbers: two innings of at most 20 overs, at most 10 wickets, at most
4 overs per bowler, no bowler twice in a row, six legal balls per over, runs that add up, a chase that stops as soon
as the target is passed, and a result that agrees with the scores. Each match is also replayed from its seed to prove
the event history is reproducible. Old engines stay covered because in-flight matches and replays still use them.
"""
import ast
import copy
import pathlib

import pytest

from app.engine.registry import ENGINES

SEEDS = range(120)
PLANS = [
    {"bat": "adaptive", "bowl": "adaptive"},
    {"bat": "attack", "bowl": "attack"},
    {"bat": "safe", "bowl": "defend"},
    {"bat": "balanced", "bowl": "balanced"},
]
LEGAL_OUTCOMES = {0, 1, 2, 3, 4, 6, "W", "B", "LB"}


def _match(eng, seed: int, playoff: bool = False):  # type: ignore[no-untyped-def]
    home = {"id": "A", "name": "A", "players": eng.squad("A", seed)}
    away = {"id": "B", "name": "B", "players": eng.squad("B", seed + 7)}
    kwargs = {"playoff": True} if playoff else {}
    m = eng.new_match(f"rules-{seed}", home, away, 50_000 + seed, **kwargs)
    m["teams"][0]["plan"].update(PLANS[seed % len(PLANS)])
    m["teams"][1]["plan"].update(PLANS[(seed // len(PLANS)) % len(PLANS)])
    return m


def _check(m) -> None:  # type: ignore[no-untyped-def]
    assert m["phase"] in ("complete", "needs_replay")
    assert len(m["innings"]) == 2
    first, second = m["innings"]
    assert first["bat"] == second["bowl"] and first["bowl"] == second["bat"]
    target = first["runs"] + 1
    for n, inn in enumerate(m["innings"], start=1):
        assert 0 <= inn["balls"] <= 120
        assert 0 <= inn["wickets"] <= 10
        assert inn["complete"]
        # every run is either off the bat or an extra
        assert sum(b["runs"] for b in inn["batters"].values()) + inn["extras"] == inn["runs"]
        assert sum(b["balls"] for b in inn["batters"].values()) == inn["balls"]
        assert sum(1 for b in inn["batters"].values() if b.get("out")) == inn["wickets"]
        # bowlers: at most 4 overs each, credited wickets exclude run outs, balls add up
        assert all(b["balls"] <= 24 for b in inn["bowlers"].values())
        assert sum(b["balls"] for b in inn["bowlers"].values()) == inn["balls"]
        run_outs = sum(1 for b in inn["batters"].values() if b.get("dismissal") == "run out")
        assert sum(b["wickets"] for b in inn["bowlers"].values()) == inn["wickets"] - run_outs
        # overs: six legal balls (the last over may be cut short), never the same bowler twice running
        overs = inn["overs"]
        assert len(overs) <= 20
        for k, over in enumerate(overs):
            legal = sum(1 for v in over["outcomes"] if v in LEGAL_OUTCOMES)
            assert legal <= 6
            if k < len(overs) - 1:
                assert legal == 6, f"over {k + 1} of innings {n} had {legal} legal balls"
            if k:
                assert over["bowler"] != overs[k - 1]["bowler"], "same bowler bowled consecutive overs"
        # the innings ended for a real reason
        ended = inn["balls"] == 120 or inn["wickets"] == 10 or (n == 2 and inn["runs"] >= target)
        assert ended, f"innings {n} stopped at {inn['runs']}/{inn['wickets']} after {inn['balls']} balls"
        # the event history replays to the same score
        events = [e for e in m["events"] if e.get("type") == "delivery" and e["innings"] == n]
        assert len(events) == sum(len(o["outcomes"]) for o in overs)
        if events:
            assert (events[-1]["runs"], events[-1]["wickets"]) == (inn["runs"], inn["wickets"])
        if n == 2:
            assert all(e["runs"] < target for e in events[:-1]), "the chase carried on after the target"
    seqs = [e["seq"] for e in m["events"]]
    assert seqs == sorted(seqs) and len(seqs) == len(set(seqs))
    # the result agrees with the scores
    if first["runs"] > second["runs"]:
        assert m["winner"] == first["bat"]
    elif second["runs"] > first["runs"]:
        assert m["winner"] == second["bat"] and second["runs"] >= target
    elif m["phase"] == "complete" and m["winner"] is not None:
        assert m.get("reason") == "Super Over"


@pytest.mark.parametrize("version", sorted(ENGINES))
def test_every_engine_keeps_the_rules_of_t20(version: str) -> None:
    eng = ENGINES[version]
    for seed in SEEDS:
        m = _match(eng, seed)
        eng.play(m)
        _check(m)


@pytest.mark.parametrize("version", sorted(ENGINES))
def test_every_engine_replays_the_same_match_from_its_seed(version: str) -> None:
    eng = ENGINES[version]
    for seed in range(20):
        a, b = _match(eng, seed), _match(eng, seed)
        eng.play(a)
        eng.play(b)
        assert a["events"] == b["events"]
        assert (a["winner"], a.get("reason")) == (b["winner"], b.get("reason"))


@pytest.mark.parametrize("version", sorted(ENGINES))
def test_over_by_over_play_matches_whole_match_play(version: str) -> None:
    """A live match stepped one over at a time (as when players reconnect) ends exactly like an offline one."""
    eng = ENGINES[version]
    for seed in range(10):
        whole, stepped = _match(eng, seed), _match(eng, seed)
        eng.play(whole)
        snapshots = 0
        while stepped["phase"] == "live":
            stepped = copy.deepcopy(stepped)  # a resumed match starts from its stored state, not live memory
            eng.step_over(stepped)
            snapshots += 1
        assert snapshots >= 20
        assert stepped["events"] == whole["events"] and stepped["winner"] == whole["winner"]


@pytest.mark.parametrize("version", sorted(ENGINES))
def test_knockout_ties_are_settled_or_replayed(version: str) -> None:
    """Knockout fixtures never end level: a Super Over decides them, or the match is marked for replay."""
    eng = ENGINES[version]
    ties = 0
    for seed in range(1500):
        m = _match(eng, seed, playoff=True)
        eng.play(m)
        _check(m)
        a, b = m["innings"]
        if a["runs"] == b["runs"]:
            ties += 1
            assert m["winner"] is not None or m["phase"] == "needs_replay"
            if m["winner"] is not None:
                assert m.get("super_overs")
    assert ties > 0, "no tie in 1500 knockout matches; widen the sample so the Super Over path is exercised"


@pytest.mark.parametrize("version", sorted(ENGINES))
def test_engine_code_cannot_see_money_or_the_clock(version: str) -> None:
    """Results come only from the squads, plans, pitch and seed: an engine imports no app code, database, time or
    network module, so spending, purchases or ads cannot reach a result."""
    src = pathlib.Path(ENGINES[version].__file__).read_text()
    allowed = {"__future__", "copy", "hashlib", "json", "math", "random", "pathlib", "collections"}
    for node in ast.walk(ast.parse(src)):
        if isinstance(node, ast.Import):
            names = [a.name.split(".")[0] for a in node.names]
        elif isinstance(node, ast.ImportFrom):
            names = [(node.module or "").split(".")[0]] if node.level == 0 else ["<relative>"]
        else:
            continue
        for name in names:
            assert name in allowed, f"{version} imports {name}"
