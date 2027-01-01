"""Balance check for bowling plans (app/domains/match/policy.py) before the `bowling_plans` flag goes on.

Plays the same seeded matches twice: once with the engine choosing every bowler, once with the home side
using a saved bowling plan. Reports the home win rate for both and the shift, for several plans:
a sensible plan (best bowlers at the death), a spin-first plan, a pace-only plan and a deliberately bad plan
(weakest bowlers everywhere). Aggregate numbers only; no seeds or per-match detail are printed.

A plan that a live manager could also choose over by over should shift results modestly. A large shift from
a simple plan would mean the plan hands an offline advantage beyond live play, so the gate is |shift| <= 5
percentage points for every plan, with the 95% interval reported.

Usage: python -m dev.bowling_plan_balance [--matches N] [--engine v7]
"""
import argparse
import math
from typing import Any

from app.domains.match import policy
from app.engine.registry import engine_for

GATE_PP = 5.0


def _team(eng: Any, prefix: str, seed: int) -> dict[str, Any]:
    return {"id": prefix, "name": prefix, "players": eng.squad(prefix, seed)}


def _bowlers(eng: Any, s: dict[str, Any], side: int) -> list[dict[str, Any]]:
    t = s["teams"][side]
    return [t["players"][p] for p in t["xi"] if eng.is_bowler(t["players"][p])]


def _by(ps: list[dict[str, Any]], key: str, rev: bool = True) -> list[str]:
    return [p["id"] for p in sorted(ps, key=lambda p: (p[key], p["id"]), reverse=rev)]


def plans(eng: Any, s: dict[str, Any], side: int) -> dict[str, dict[str, list[str]]]:
    b = _bowlers(eng, s, side)
    best = _by(b, "bowling")
    spin = [p["id"] for p in b if p["role"] == "Spinner"]
    pace = [p["id"] for p in b if p["role"] == "Fast bowler"]
    worst = _by(b, "bowling", rev=False)
    return {
        "best at death": {"powerplay": best[2:] + best[:2], "middle": best[2:], "death": best},
        "spin first": {"powerplay": spin + best, "middle": spin + best, "death": best},
        "pace only": {"powerplay": pace, "middle": pace, "death": pace},
        "weakest everywhere": {"powerplay": worst, "middle": worst, "death": worst},
    }


def run(n: int, version: str, rule: str = policy.TOP_TWO) -> list[tuple[str, float, float, float, float]]:
    eng = engine_for(version)
    base_wins = 0.0
    wins: dict[str, float] = {}
    diffs: dict[str, list[float]] = {}
    for seed in range(n):
        def fresh(seed: int = seed) -> dict[str, Any]:
            s: dict[str, Any] = eng.new_match(f"m{seed}", _team(eng, "h", seed), _team(eng, "a", seed + 100000),
                                              f"bal-{seed}")
            return s
        ref = fresh()
        policy.play(eng, ref)
        w0 = 1.0 if ref["winner"] == 0 else 0.5 if ref["winner"] is None else 0.0
        base_wins += w0
        for name, ph in plans(eng, fresh(), 0).items():
            s = fresh()
            s["teams"][0]["plan"]["bowl_phases"] = ph
            if rule:
                s["teams"][0]["plan"]["bowl_plan_rule"] = rule
            policy.play(eng, s)
            w = 1.0 if s["winner"] == 0 else 0.5 if s["winner"] is None else 0.0
            wins[name] = wins.get(name, 0.0) + w
            diffs.setdefault(name, []).append(w - w0)
    out = []
    for name, total in wins.items():
        d = diffs[name]
        mean = sum(d) / n
        sd = math.sqrt(sum((x - mean) ** 2 for x in d) / (n - 1))
        half = 1.96 * sd / math.sqrt(n)
        out.append((name, 100 * base_wins / n, 100 * total / n, 100 * mean, 100 * half))
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--matches", type=int, default=2000)
    ap.add_argument("--engine", default="v7")
    ap.add_argument("--rule", default=policy.TOP_TWO, help="plan rule; 'any' = the first rule (any eligible bowler)")
    a = ap.parse_args()
    rule = "" if a.rule == "any" else a.rule
    print(f"engine {a.engine}, rule {a.rule}, {a.matches} paired matches, gate |shift| <= {GATE_PP} pp")
    ok = True
    for name, base, with_plan, shift, half in run(a.matches, a.engine, rule):
        passed = abs(shift) <= GATE_PP
        ok &= passed
        print(f"{name:20s} home win {base:5.1f}% -> {with_plan:5.1f}%  shift {shift:+5.1f} pp (+/- {half:.1f})"
              f"  {'PASS' if passed else 'FAIL'}")
    print("GATE", "PASS" if ok else "FAIL")


if __name__ == "__main__":
    main()
