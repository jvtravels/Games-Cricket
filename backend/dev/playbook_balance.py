"""Balance check for tactical playbooks (policy playbook-v1).

Paired seeds: every match is played once with no playbook and once with each sample playbook on the home side,
same squads, same seed. Reports home win rate and the paired shift with a 95% interval. Gate: no sample
playbook may move the win rate by more than GATE_PP percentage points either way, so a playbook steers a side
without becoming a must-have or a trap.

    PYTHONPATH=. python dev/playbook_balance.py --n 2000 --version v7
"""
import argparse
import math
from typing import Any

from app.domains.match import playbook, policy
from app.engine.registry import engine_for

GATE_PP = 5.0


def R(when: str, do: str, at: int | None = None) -> dict[str, Any]:
    return {"when": when, "at": at, "do": do}


SAMPLES: dict[str, list[dict[str, Any]]] = {
    "all out attack": [R("powerplay", "bat_attack"), R("partnership", "bat_attack", 30),
                       R("rrr_high", "bat_attack", 9), R("lower_order", "bat_attack", 7)],
    "cautious": [R("early_wickets", "bat_safe", 3), R("lower_order", "bat_safe", 7)],
    "spin squeeze": [R("weak_vs_spin", "bowl_spin"), R("scoring_fast", "bowl_defend", 9)],
    "containment": [R("scoring_fast", "bowl_defend", 9), R("death_reserve", "bowl_reserve", 2)],
    "sensible": [R("early_wickets", "bat_balanced", 3), R("powerplay", "bat_attack"),
                 R("rrr_high", "bat_attack", 10), R("partnership", "bat_attack", 50),
                 R("weak_vs_spin", "bowl_spin"), R("scoring_fast", "bowl_defend", 10),
                 R("death_reserve", "bowl_reserve", 2), R("impact_bat", "impact", 4),
                 R("impact_bowl", "impact", 10)],
    "early impact": [R("impact_bat", "impact", 3), R("impact_bowl", "impact", 8)],
    "aggressive bowling": [R("scoring_fast", "bowl_attack", 9)],
}


def _team(eng: Any, prefix: str, seed: int) -> dict[str, Any]:
    return {"id": prefix, "name": prefix, "players": eng.squad(prefix, seed)}


def run(n: int, version: str) -> list[tuple[str, float, float, float, float]]:
    eng = engine_for(version)
    base = 0.0
    wins: dict[str, float] = {}
    diffs: dict[str, list[float]] = {}
    for seed in range(n):
        def fresh(seed: int = seed) -> dict[str, Any]:
            s: dict[str, Any] = eng.new_match(f"m{seed}", _team(eng, "h", seed), _team(eng, "a", seed + 100000),
                                              f"pb-{seed}")
            return s
        ref = fresh()
        policy.play(eng, ref)
        w0 = 1.0 if ref["winner"] == 0 else 0.5 if ref["winner"] is None else 0.0
        base += w0
        for name, rules in SAMPLES.items():
            s = fresh()
            s["teams"][0]["plan"]["playbook"] = {"version": playbook.POLICY.version,
                                                 "rules": playbook.validate_rules(rules)}
            policy.play(eng, s)
            w = 1.0 if s["winner"] == 0 else 0.5 if s["winner"] is None else 0.0
            wins[name] = wins.get(name, 0.0) + w
            diffs.setdefault(name, []).append(w - w0)
    out = []
    for name, total in wins.items():
        d = diffs[name]
        mean = sum(d) / n
        sd = math.sqrt(sum((x - mean) ** 2 for x in d) / (n - 1))
        out.append((name, 100 * base / n, 100 * total / n, 100 * mean, 100 * 1.96 * sd / math.sqrt(n)))
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=1000)
    ap.add_argument("--version", default="v7")
    a = ap.parse_args()
    rows = run(a.n, a.version)
    ok = True
    print(f"engine {a.version}, {a.n} paired matches, gate |shift| <= {GATE_PP} pp")
    for name, b, w, shift, half in rows:
        flag = "ok" if abs(shift) <= GATE_PP else "FAIL"
        ok = ok and flag == "ok"
        print(f"{name:20s} base {b:5.1f}%  with {w:5.1f}%  shift {shift:+5.1f} pp (95% +/- {half:.1f})  {flag}")
    print("GATE PASS" if ok else "GATE FAIL")


if __name__ == "__main__":
    main()
