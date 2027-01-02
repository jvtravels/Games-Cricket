"""Overseas rule (policy overseas-v1) without a database: the country list, line-up rules, the best-XI search,
the Impact Player guard, and that a match without overseas lists plays exactly as before (golden)."""
import copy
import json
import uuid
from typing import Any

import pytest

from app.domains.clubs import countries
from app.domains.match import policy
from app.domains.players.starter import generate
from app.domains.squad import overseas, rules
from app.engine.registry import engine_for
from app.engine.v3 import engine as v3

VERSIONS = ("v3", "v4", "v5", "v6", "v7")


def _squad(seed: int) -> list[dict[str, Any]]:
    return generate(uuid.UUID(int=seed), seed)


def _team(seed: int, name: str, ov: set[str] | None = None) -> dict[str, Any]:
    ps = _squad(seed)
    picked = overseas.best_lineup(ps, ov)
    assert picked is not None
    xi, bench = picked
    t: dict[str, Any] = {"id": name, "name": name, "players": ps, "xi": xi, "bench": bench}
    if ov is not None:
        t["overseas"] = {"policy": overseas.POLICY.version, "cap": overseas.POLICY.xi_cap, "ids": sorted(ov)}
    return t


def test_country_list_is_global_and_valid() -> None:
    codes = [c for c, _ in countries.COUNTRIES]
    assert len(codes) == len(set(codes)) == 249
    assert all(len(c) == 2 and c.isupper() for c in codes)
    assert countries.valid("IN") and countries.valid("BR") and countries.valid("JP")
    assert not countries.valid("XX") and not countries.valid("in") and not countries.valid("IND")
    assert all(n for _, n in countries.COUNTRIES)


def test_derived_nationality_is_fixed_per_player() -> None:
    pid = uuid.UUID(int=42)
    assert countries.derived(pid) == countries.derived(str(pid))
    assert all(countries.valid(countries.derived(uuid.UUID(int=i))) for i in range(300))
    # weights are honoured roughly (IN is the biggest share of the fixed mix)
    draws = [countries.derived(uuid.UUID(int=i)) for i in range(3000)]
    assert max(set(draws), key=draws.count) == "IN"


def test_problems_counts_overseas_in_xi_only() -> None:
    ps = _squad(7)
    xi, bench = v3.default_lineup(ps)
    assert rules.problems(ps, xi, bench) == []
    assert rules.problems(ps, xi, bench, set()) == []
    ov = set(xi[:5])
    probs = rules.problems(ps, xi, bench, ov)
    assert probs == ["Pick at most 4 overseas players in the XI; you have 5."]
    # overseas players on the bench don't count
    assert rules.problems(ps, xi, bench, set(xi[:4]) | set(bench)) == []


@pytest.mark.parametrize("seed", range(1, 25))
def test_best_lineup_keeps_cap_and_is_legal(seed: int) -> None:
    ps = _squad(seed)
    # without a country: exactly the engine's own pick
    assert overseas.best_lineup(ps, None) == tuple(v3.default_lineup(ps))
    # the strongest 8 players are overseas: the XI may only use 4 of them
    ov = {p["id"] for p in sorted(ps, key=lambda p: -p["rating"])[:8]}
    got = overseas.best_lineup(ps, ov)
    assert got is not None
    xi, bench = got
    assert v3.valid_xi(ps, xi, bench)
    assert overseas.count_in(xi, ov) <= 4
    assert rules.problems(ps, xi, bench, ov) == []


def test_best_lineup_none_when_no_legal_xi() -> None:
    ps = _squad(3)
    keepers = {p["id"] for p in ps if p["role"] == "Wicketkeeper"}
    # every player overseas except a handful: no legal XI of 11 with at most 4 overseas
    dom = [p["id"] for p in ps if p["id"] not in keepers][:5]
    ov = {p["id"] for p in ps} - set(dom)
    assert overseas.best_lineup(ps, ov) is None


def _state(version: str, seed: str, ov_home: set[str] | None) -> tuple[Any, dict[str, Any]]:
    eng = engine_for(version)
    home, away = _team(11, "H", ov_home), _team(12, "A")
    s = eng.new_match("m1", copy.deepcopy(home), copy.deepcopy(away), seed, False)
    overseas.attach(s, home, away)
    for side in (0, 1):
        s["teams"][side]["plan"]["impact"] = "auto"
    return eng, s


@pytest.mark.parametrize("version", VERSIONS)
def test_no_overseas_lists_is_byte_identical(version: str) -> None:
    """Golden: a state without overseas lists (every match stored before overseas-v1) plays exactly as before."""
    eng, s = _state(version, "golden-seed", None)
    assert "overseas" not in s
    a, b = copy.deepcopy(s), copy.deepcopy(s)
    eng.play(a)
    while b["phase"] == "live":
        eng.step_over(b, policy.with_bowling_plan(eng, b, overseas.guard(eng, b, {})))
    assert json.dumps(a, sort_keys=True, default=str) == json.dumps(b, sort_keys=True, default=str)
    c = copy.deepcopy(s)
    policy.play(eng, c)
    assert json.dumps(a, sort_keys=True, default=str) == json.dumps(c, sort_keys=True, default=str)


@pytest.mark.parametrize("version", VERSIONS)
def test_guard_same_as_engine_when_nothing_is_blocked(version: str) -> None:
    """With lists but fewer than 4 overseas in the XI, the guard changes nothing the engine would do."""
    home = _team(11, "H")
    ov = set(home["xi"][:2])  # 2 overseas in the XI, everyone on the bench domestic
    eng, s = _state(version, "seed-2", ov)
    assert s["overseas"]["0"]["ids"] == sorted(ov)
    a, b = copy.deepcopy(s), copy.deepcopy(s)
    del a["overseas"]
    eng.play(a)
    policy.play(eng, b)
    del b["overseas"]
    assert json.dumps(a, sort_keys=True, default=str) == json.dumps(b, sort_keys=True, default=str)


@pytest.mark.parametrize("version", VERSIONS)
@pytest.mark.parametrize("seed", ["s1", "s2", "s3", "s4", "s5", "s6"])
def test_full_quota_never_brings_an_overseas_impact_player(version: str, seed: str) -> None:
    home = _team(11, "H")
    ov = set(home["xi"][:4]) | set(home["bench"])  # full quota in the XI, every nominee overseas
    eng, s = _state(version, seed, ov)
    bench = list(s["teams"][0]["bench"])
    assert all(overseas.blocked(s, 0, b) for b in bench)
    policy.play(eng, s)
    assert s["phase"] == "complete"
    xi_after = s["teams"][0]["xi"]
    assert sum(1 for x in xi_after if x in ov) <= 4
    assert not any(b in xi_after for b in bench)
    assert s["teams"][0]["impact_used"] is False  # the only nominees were overseas
    base = _state(version, seed, None)
    base[0].play(base[1])
    assert base[1]["teams"][0]["impact_used"] is True  # without the rule the engine would have swapped


@pytest.mark.parametrize("version", VERSIONS)
@pytest.mark.parametrize("seed", ["s1", "s2", "s3", "s4"])
def test_full_quota_takes_a_domestic_nominee_instead(version: str, seed: str) -> None:
    home = _team(11, "H")
    domestic = home["bench"][-1]
    ov = set(home["xi"][:4]) | (set(home["bench"]) - {domestic})
    eng, s = _state(version, seed, ov)
    policy.play(eng, s)
    assert s["phase"] == "complete"
    came_on = [x for x in s["teams"][0]["xi"] if x in home["bench"]]
    assert came_on in ([], [domestic])
    assert sum(1 for x in s["teams"][0]["xi"] if x in ov) <= 4


def test_guard_drops_an_explicit_blocked_swap() -> None:
    home = _team(11, "H")
    ov = set(home["xi"][:4]) | {home["bench"][0]}
    eng, s = _state("v3", "seed-x", ov)
    i = eng.current(s)
    side = 0
    step = {str(side): {"impact": {"incoming": home["bench"][0], "outgoing": home["xi"][5]}}}
    out = overseas.guard(eng, s, step)
    assert out[str(side)]["impact"] is None
    # a domestic nominee is allowed through untouched
    ok = {str(side): {"impact": {"incoming": home["bench"][1], "outgoing": home["xi"][5]}}}
    assert overseas.guard(eng, s, ok)[str(side)] == ok[str(side)]
    assert i["bat"] in (0, 1)


def test_guard_is_identity_without_lists() -> None:
    eng, s = _state("v3", "seed-y", None)
    step = {"0": {"intent": "attack"}}
    assert overseas.guard(eng, s, step) is step
