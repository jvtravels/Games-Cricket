"""Playoff ties are settled by the frozen V3 Super Over; league ties stay ties. Fixed seeds, deterministic."""
from app.engine.v3 import engine as eng

T = lambda p, s: {"id": p, "name": p, "players": eng.squad(p, s)}
# Seeds found by scanning 6000 playoff matches; 36 needed more than one Super Over round.
SEEDS = [36, 184, 258, 284, 362, 1040, 2922]


def _play(seed: int, playoff: bool) -> dict:  # type: ignore[type-arg]
    m = eng.new_match(f"p{seed}", T("A", seed), T("B", seed + 1), seed, playoff)
    eng.play(m)
    return m


def test_playoff_tie_is_decided_by_super_over() -> None:
    for s in SEEDS:
        m = _play(s, True)
        assert m["phase"] == "complete" and m["winner"] in (0, 1) and m["reason"] == "Super Over", s
        assert m["innings"][0]["runs"] == m["innings"][1]["runs"]
        last = m["super_overs"][-1]
        assert last[0] != last[1]
        assert m["winner"] == int(last[1] > last[0])
        assert _play(s, True)["super_overs"] == m["super_overs"]  # deterministic


def test_a_repeated_tie_goes_to_another_round() -> None:
    assert len(_play(36, True)["super_overs"]) > 1 and len(_play(1040, True)["super_overs"]) > 1


def test_the_same_tie_in_a_league_match_stays_a_tie() -> None:
    for s in SEEDS:
        m = _play(s, False)
        assert m["winner"] is None and m["reason"] == "Tie" and "super_overs" not in m
