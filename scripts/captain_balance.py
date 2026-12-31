"""Balance evidence for engine v4 captaincy. Identical squads on both sides, so any win-share gap is the captain.
Side-swapped on every seed (the captained team bats first in one half and second in the other, and is home/away
in turn). Reports win share excluding ties with a 95% interval. Aggregate only; no real-player data.
Run from backend/: PYTHONPATH=. .venv/bin/python ../scripts/captain_balance.py [N]"""
import copy
import math
import sys

from app.engine import captaincy as v4
from app.engine.v3 import engine as eng


def clone(team: dict, prefix: str) -> dict:  # type: ignore[type-arg]
    t = copy.deepcopy(team)
    ren = {p["id"]: f"{prefix}-{p['id'].split('-')[-1]}" for p in t["players"]}
    for p in t["players"]:
        p["id"] = ren[p["id"]]
    t["id"] = t["name"] = prefix
    t["xi"], t["bench"] = [ren[x] for x in t["xi"]], [ren[x] for x in t["bench"]]
    return t


def run(n: int, pick: str) -> tuple[float, float, int]:
    wins = games = ties = 0
    for seed in range(n):
        base = {"id": "A", "name": "A", "players": eng.squad("A", seed)}
        base["xi"], base["bench"] = eng.default_lineup(base["players"])
        a, b = clone(base, "A"), clone(base, "B")
        by = sorted(a["xi"], key=lambda x: next(p for p in a["players"] if p["id"] == x)["composure"])
        cap = {"best": by[-1], "worst": by[0], "median": by[len(by) // 2]}[pick]
        a = v4.apply_captaincy(a, cap, None)
        for swap in (False, True):
            home, away = (b, a) if swap else (a, b)
            m = eng.new_match(f"c{seed}{swap}", copy.deepcopy(home), copy.deepcopy(away), seed)
            eng.play(m)
            if m["winner"] is None:
                ties += 1
                continue
            games += 1
            wins += (m["winner"] == (1 if swap else 0))
    p = wins / games
    return p, 1.96 * math.sqrt(p * (1 - p) / games), ties


if __name__ == "__main__":
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 1500
    for pick in ("best", "median", "worst"):
        p, ci, ties = run(n, pick)
        print(f"{pick:>6} captain: win share {100 * p:.1f}% +/- {100 * ci:.1f} (n={2 * n}, ties {ties})")
