"""Does any fixed tactic beat the adaptive default? RELEASE_GATES: investigate any fixed policy that wins >=60%.
Identical squads, side-swapped, ties excluded, 95% interval. Aggregate only.
Run from backend/: ENGINE=v3|v4 PYTHONPATH=. .venv/bin/python ../scripts/tactic_dominance.py [N]"""
import copy
import importlib
import math
import os
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])
import captain_balance as cb

eng = importlib.import_module(f"app.engine.{os.environ.get('ENGINE', 'v3')}.engine")


def share(plan_a: dict, plan_b: dict, n: int) -> str:  # type: ignore[type-arg]
    w = g = 0
    for seed in range(n):
        base = {"id": "A", "name": "A", "players": eng.squad("A", seed)}
        base["xi"], base["bench"] = eng.default_lineup(base["players"])
        a, b = cb.clone(base, "A"), cb.clone(base, "B")
        for swap in (False, True):
            h, aw = (b, a) if swap else (a, b)
            m = eng.new_match(f"c{seed}{swap}", copy.deepcopy(h), copy.deepcopy(aw), seed)
            side = 1 if swap else 0
            m["teams"][side]["plan"].update(plan_a)
            m["teams"][1 - side]["plan"].update(plan_b)
            eng.play(m)
            if m["winner"] is not None:
                g += 1
                w += m["winner"] == side
    p = w / g
    return f"{100 * p:.1f}% +/- {196 * math.sqrt(p * (1 - p) / g):.1f}"


if hasattr(eng, 'DEFEND_SCALE') and os.environ.get('SCALE'):
    eng.DEFEND_SCALE = float(os.environ['SCALE'])
if hasattr(eng, 'DEFEND_WICKET_RELIEF') and os.environ.get('RELIEF'):
    eng.DEFEND_WICKET_RELIEF = float(os.environ['RELIEF'])

if __name__ == "__main__":
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 800
    ad = {"bat": "adaptive", "bowl": "adaptive"}
    for k in ("attack", "balanced", "defend"):
        print(f"bowl {k:>8} vs adaptive: {share({'bowl': k}, ad, n)}")
    for k in ("attack", "balanced", "safe"):
        print(f"bat  {k:>8} vs adaptive: {share({'bat': k}, ad, n)}")
