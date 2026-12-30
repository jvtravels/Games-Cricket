"""Balance guardrails from docs/RELEASE_GATES.md: side symmetry and no dominant fixed tactic."""
from app.engine.v3 import engine as e

N = 500  # matched seed pairs; raise for release-gate runs (>=1000)


def _squads(seed: int):  # type: ignore[no-untyped-def]
    return e.squad("A", seed), e.squad("B", seed)


def _wins(plan_a: dict[str, str], plan_b: dict[str, str]) -> tuple[int, int]:
    """Return (A wins, decided matches). Each seed is played twice with sides swapped."""
    wins = decided = 0
    for seed in range(N):
        pa, pb = _squads(seed)
        for swap in (False, True):
            home = {"id": "A", "name": "A", "players": pa}
            away = {"id": "B", "name": "B", "players": pb}
            order = (away, home) if swap else (home, away)
            m = e.new_match(f"s{seed}{swap}", order[0], order[1], 10_000 + seed)
            for side, team in enumerate(order):
                team_id = team["id"]
                m["teams"][side]["plan"].update(plan_a if team_id == "A" else plan_b)
            e.play(m)
            if m["winner"] is None:
                continue
            decided += 1
            winner_id = m["teams"][m["winner"]]["id"]
            wins += winner_id == "A"
    return wins, decided


def test_equal_teams_side_symmetry() -> None:
    adaptive = {"bat": "adaptive", "bowl": "adaptive"}
    w, d = _wins(adaptive, adaptive)
    assert 0.45 <= w / d <= 0.55, f"A won {w}/{d}"


def test_no_fixed_tactic_dominates_adaptive() -> None:
    adaptive = {"bat": "adaptive", "bowl": "adaptive"}
    for name, plan in {
        "always_attack": {"bat": "attack", "bowl": "attack"},
        "always_safe": {"bat": "safe", "bowl": "defend"},
        "balanced": {"bat": "balanced", "bowl": "balanced"},
    }.items():
        w, d = _wins(plan, adaptive)
        assert w / d < 0.60, f"{name} wins {w}/{d} vs adaptive"
