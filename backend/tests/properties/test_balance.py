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


def _phase_script_wins(eng, n: int = 300) -> tuple[int, int]:  # type: ignore[no-untyped-def]
    """A scripted manager (attack overs 1-6 and 16-20, balanced between, bowling defend) vs the adaptive default."""
    w = d = 0
    for seed in range(n):
        pa, pb = eng.squad("A", seed), eng.squad("B", seed)
        for swap in (False, True):
            home = {"id": "A", "name": "A", "players": pa}
            away = {"id": "B", "name": "B", "players": pb}
            order = (away, home) if swap else (home, away)
            m = eng.new_match(f"s{seed}{swap}", order[0], order[1], 10_000 + seed)
            me = next(i for i, t in enumerate(order) if t["id"] == "A")
            while m["phase"] == "live":
                i = eng.current(m)
                over = i["balls"] // 6
                intent = ("attack" if over < 6 or over >= 15 else "balanced") if i["bat"] == me else "defend"
                eng.step_over(m, {str(me): {"intent": intent}})
            if m["winner"] is None:
                continue
            d += 1
            w += order[m["winner"]]["id"] == "A"
    return w, d


def test_v5_phase_aware_script_is_not_dominant() -> None:
    """On v3 this script won ~69.8% and on v4 ~63.8% (300 pairs). v5 must keep it near even."""
    from app.engine.v5 import engine as e5
    w, d = _phase_script_wins(e5)
    assert w / d < 0.58, f"v5 phase script wins {w}/{d}"


def test_v5_no_fixed_tactic_dominates_adaptive() -> None:
    from app.engine.v5 import engine as e5
    adaptive = {"bat": "adaptive", "bowl": "adaptive"}
    for name, plan in {"always_attack": {"bat": "attack", "bowl": "attack"},
                       "always_safe": {"bat": "safe", "bowl": "defend"},
                       "balanced": {"bat": "balanced", "bowl": "balanced"},
                       "defend_only": {"bat": "adaptive", "bowl": "defend"}}.items():
        w, d = _wins(plan, adaptive, e5)
        assert w / d < 0.58, f"v5 {name} wins {w}/{d} vs adaptive"


def test_v5_equal_teams_side_symmetry() -> None:
    from app.engine.v5 import engine as e5
    adaptive = {"bat": "adaptive", "bowl": "adaptive"}
    w, d = _wins(adaptive, adaptive, e5)
    assert 0.45 <= w / d <= 0.55, f"A won {w}/{d}"


def test_v6_keeps_the_v5_balance_gates() -> None:
    """v6 changes only the surface draw (platform-independent). It must pass the same gates as v5."""
    from app.engine.v6 import engine as e6
    adaptive = {"bat": "adaptive", "bowl": "adaptive"}
    w, d = _wins(adaptive, adaptive, e6)
    assert 0.45 <= w / d <= 0.55, f"v6 side symmetry {w}/{d}"
    for name, plan in {"always_attack": {"bat": "attack", "bowl": "attack"},
                       "always_safe": {"bat": "safe", "bowl": "defend"},
                       "balanced": {"bat": "balanced", "bowl": "balanced"},
                       "defend_only": {"bat": "adaptive", "bowl": "defend"}}.items():
        w, d = _wins(plan, adaptive, e6)
        assert w / d < 0.56, f"v6 {name} wins {w}/{d} vs adaptive"
    w, d = _phase_script_wins(e6)
    assert w / d < 0.56, f"v6 phase script wins {w}/{d}"


def test_v7_keeps_the_balance_gates() -> None:
    """v7 (the live engine) adds form, pitch reports, specialisations and bowling plans. Same gates as v6."""
    from app.engine.v7 import engine as e7
    adaptive = {"bat": "adaptive", "bowl": "adaptive"}
    w, d = _wins(adaptive, adaptive, e7)
    assert 0.45 <= w / d <= 0.55, f"v7 side symmetry {w}/{d}"
    for name, plan in {"always_attack": {"bat": "attack", "bowl": "attack"},
                       "always_safe": {"bat": "safe", "bowl": "defend"},
                       "balanced": {"bat": "balanced", "bowl": "balanced"},
                       "defend_only": {"bat": "adaptive", "bowl": "defend"}}.items():
        w, d = _wins(plan, adaptive, e7)
        assert w / d < 0.56, f"v7 {name} wins {w}/{d} vs adaptive"
    w, d = _phase_script_wins(e7)
    assert w / d < 0.56, f"v7 phase script wins {w}/{d}"


def _boost(players: list[dict], by: int) -> list[dict]:  # type: ignore[type-arg]
    out = []
    for p in players:
        q = dict(p)
        for k in ("batting", "bowling", "rating"):
            q[k] = min(99, q[k] + by)
        out.append(q)
    return out


def test_v7_better_squads_win_more_but_not_always() -> None:
    """Balanced randomness: a squad rated 5 points higher should usually win, but upsets must still happen."""
    from app.engine.v7 import engine as e7
    w = d = 0
    for seed in range(N):
        for swap in (False, True):
            strong = {"id": "A", "name": "A", "players": _boost(e7.squad("A", seed), 5)}
            weak = {"id": "B", "name": "B", "players": e7.squad("B", seed)}
            order = (weak, strong) if swap else (strong, weak)
            m = e7.new_match(f"q{seed}{swap}", order[0], order[1], 20_000 + seed)
            e7.play(m)
            if m["winner"] is None:
                continue
            d += 1
            w += order[m["winner"]]["id"] == "A"
    assert 0.58 <= w / d <= 0.90, f"stronger squad won {w}/{d}"


def test_v7_auto_impact_evidence_keeps_the_flag_off() -> None:
    """Evidence for the `auto_impact` flag (measured 2027-01-02, 500 seed pairs, sides swapped):
      auto swap vs never swapping: 447/986 = 45.3%   auto vs auto: 507/985 = 51.5%
    The v7 recommendation HURTS the club that uses it: when bowling first it swaps a bowler in for a top-order batter
    or keeper who has not batted yet, weakening the chase. So `auto_impact` must stay off on v7; a fixed
    recommendation belongs in a new engine version with its own evidence. This test fails if that changes, so the
    decision is revisited with numbers."""
    from app.engine.v7 import engine as e7
    adaptive = {"bat": "adaptive", "bowl": "adaptive"}
    w, d = _wins({**adaptive, "impact": "auto"}, {**adaptive, "impact": "manual"}, e7)
    assert w / d < 0.50, f"auto impact now wins {w}/{d} vs no swap: re-run the evidence before enabling the flag"
    w, d = _wins({**adaptive, "impact": "auto"}, {**adaptive, "impact": "auto"}, e7)
    assert 0.45 <= w / d <= 0.55, f"auto vs auto side symmetry {w}/{d}"


def test_v8_keeps_the_balance_gates() -> None:
    """v8 (spec 16: adaptive bowling that reads the match, part-timers, captaincy, spin all-rounders, refitted
    wickets). Same gates as v7, plus the stronger squad still usually wins but not always."""
    from app.engine.v8 import engine as e8
    adaptive = {"bat": "adaptive", "bowl": "adaptive"}
    w, d = _wins(adaptive, adaptive, e8)
    assert 0.45 <= w / d <= 0.55, f"v8 side symmetry {w}/{d}"
    for name, plan in {"always_attack": {"bat": "attack", "bowl": "attack"},
                       "always_safe": {"bat": "safe", "bowl": "defend"},
                       "balanced": {"bat": "balanced", "bowl": "balanced"},
                       "defend_only": {"bat": "adaptive", "bowl": "defend"}}.items():
        w, d = _wins(plan, adaptive, e8)
        assert w / d < 0.56, f"v8 {name} wins {w}/{d} vs adaptive"
    w, d = _phase_script_wins(e8)
    assert w / d < 0.56, f"v8 phase script wins {w}/{d}"
    w = d = 0
    for seed in range(N):
        for swap in (False, True):
            strong = {"id": "A", "name": "A", "players": _boost(e8.squad("A", seed), 5)}
            weak = {"id": "B", "name": "B", "players": e8.squad("B", seed)}
            order = (weak, strong) if swap else (strong, weak)
            m = e8.new_match(f"q{seed}{swap}", order[0], order[1], 20_000 + seed)
            e8.play(m)
            if m["winner"] is None:
                continue
            d += 1
            w += order[m["winner"]]["id"] == "A"
    assert 0.58 <= w / d <= 0.90, f"v8 stronger squad won {w}/{d}"


def test_v8_auto_impact_helps_the_club_that_uses_it() -> None:
    """v8 moves the automatic swap to the second innings (measured 2027-01-02, 500 seed pairs, sides swapped):
      auto swap vs never swapping: 500/984 = 50.8% (v7: 45.3%)   auto vs auto: 495/987 = 50.2%
    So on v8 the saved 'auto' choice may reach matches. Fails if the swap ever hurts its user again."""
    from app.engine.v8 import engine as e8
    adaptive = {"bat": "adaptive", "bowl": "adaptive"}
    w, d = _wins({**adaptive, "impact": "auto"}, {**adaptive, "impact": "manual"}, e8)
    assert w / d >= 0.50, f"v8 auto impact wins only {w}/{d} vs no swap"
    w, d = _wins({**adaptive, "impact": "auto"}, {**adaptive, "impact": "auto"}, e8)
    assert 0.45 <= w / d <= 0.55, f"v8 auto vs auto side symmetry {w}/{d}"


def test_v9_keeps_the_balance_gates() -> None:
    """v9 changes only run outs and hit wicket; every v8 balance gate still holds."""
    from app.engine.v9 import engine as e9
    adaptive = {"bat": "adaptive", "bowl": "adaptive"}
    w, d = _wins(adaptive, adaptive, e9)
    assert 0.45 <= w / d <= 0.55, f"v9 side symmetry {w}/{d}"
    for name, plan in {"always_attack": {"bat": "attack", "bowl": "attack"},
                       "always_safe": {"bat": "safe", "bowl": "defend"},
                       "balanced": {"bat": "balanced", "bowl": "balanced"},
                       "defend_only": {"bat": "adaptive", "bowl": "defend"}}.items():
        w, d = _wins(plan, adaptive, e9)
        assert w / d < 0.56, f"v9 {name} wins {w}/{d} vs adaptive"
    w, d = _phase_script_wins(e9)
    assert w / d < 0.56, f"v9 phase script wins {w}/{d}"
    w = d = 0
    for seed in range(N):
        for swap in (False, True):
            strong = {"id": "A", "name": "A", "players": _boost(e9.squad("A", seed), 5)}
            weak = {"id": "B", "name": "B", "players": e9.squad("B", seed)}
            order = (weak, strong) if swap else (strong, weak)
            m = e9.new_match(f"q{seed}{swap}", order[0], order[1], 20_000 + seed)
            e9.play(m)
            if m["winner"] is None:
                continue
            d += 1
            w += order[m["winner"]]["id"] == "A"
    assert 0.58 <= w / d <= 0.90, f"v9 stronger squad won {w}/{d}"
    w, d = _wins({**adaptive, "impact": "auto"}, {**adaptive, "impact": "manual"}, e9)
    assert w / d >= 0.50, f"v9 auto impact wins only {w}/{d} vs no swap"
