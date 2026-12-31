"""Balance guardrails from docs/RELEASE_GATES.md: side symmetry and no dominant fixed tactic."""
from app.engine.v3 import engine as e
from app.engine.v4 import engine as e4

N = 500  # matched seed pairs; raise for release-gate runs (>=1000)


def _squads(seed: int, eng=e):  # type: ignore[no-untyped-def]
    return eng.squad("A", seed), eng.squad("B", seed)


def _wins(plan_a: dict[str, str], plan_b: dict[str, str], eng=e) -> tuple[int, int]:  # type: ignore[no-untyped-def]
    """Return (A wins, decided matches). Each seed is played twice with sides swapped."""
    wins = decided = 0
    for seed in range(N):
        pa, pb = _squads(seed, eng)
        for swap in (False, True):
            home = {"id": "A", "name": "A", "players": pa}
            away = {"id": "B", "name": "B", "players": pb}
            order = (away, home) if swap else (home, away)
            m = eng.new_match(f"s{seed}{swap}", order[0], order[1], 10_000 + seed)
            for side, team in enumerate(order):
                team_id = team["id"]
                m["teams"][side]["plan"].update(plan_a if team_id == "A" else plan_b)
            eng.play(m)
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


def test_v4_defend_only_bowling_is_not_dominant() -> None:
    """Engine v3 let 'always defend' bowling win ~60.6% vs adaptive (500 pairs). v4 must stay near even."""
    w, d = _wins({"bat": "adaptive", "bowl": "defend"}, {"bat": "adaptive", "bowl": "adaptive"}, e4)
    assert w / d < 0.56, f"v4 defend-only wins {w}/{d}"


def test_v4_no_fixed_tactic_dominates_adaptive() -> None:
    adaptive = {"bat": "adaptive", "bowl": "adaptive"}
    for name, plan in {"always_attack": {"bat": "attack", "bowl": "attack"},
                       "always_safe": {"bat": "safe", "bowl": "defend"},
                       "balanced": {"bat": "balanced", "bowl": "balanced"}}.items():
        w, d = _wins(plan, adaptive, e4)
        assert w / d < 0.60, f"v4 {name} wins {w}/{d} vs adaptive"
