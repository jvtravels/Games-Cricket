"""Pitch assignment balance report (evidence for the pitch_reports flag). Run from backend/:
   PYTHONPATH=. .venv/bin/python ../scripts/pitch_balance_report.py

Compares the engine's own independent draw (each match picks a pitch at random) with the balanced assignment
(`conditions.choose_pitch`) over many simulated clubs playing overlapping competitions. Also measures, with the
real v7 engine, how often the toss winner wins on each pitch, to show the assignment changes who gets which pitch
and not what a pitch does. Deterministic (fixed seeds)."""
import random
import statistics
from collections import Counter

from app.domains.match.conditions import PITCHES, apply_pitch, choose_pitch
from app.engine.registry import ENGINES


def spread(per: dict[str, Counter[str]]) -> list[int]:
    return [max(c[p] for p in PITCHES) - min(c[p] for p in PITCHES) for c in per.values() if sum(c.values())]


def league_sim(mode: str, seed: int = 11, clubs: int = 200, comps: int = 300, size: int = 8) -> dict[str, float]:
    rng = random.Random(seed)
    names = [f"c{i}" for i in range(clubs)]
    per: dict[str, Counter[str]] = {c: Counter() for c in names}
    total: Counter[str] = Counter()
    for _ in range(comps):
        g = rng.sample(names, size)
        for i, h in enumerate(g):
            for a in g[i + 1:]:
                p = choose_pitch(per[h], per[a], total, rng) if mode == "balanced" else rng.choice(PITCHES)
                per[h][p] += 1
                per[a][p] += 1
                total[p] += 1
    s = spread(per)
    n = sum(total.values())
    return {"mean_spread": statistics.mean(s), "max_spread": max(s), "p95_spread": sorted(s)[int(len(s) * .95)],
            **{f"share_{p}": total[p] / n for p in PITCHES}}


def toss_edge(n: int = 600) -> dict[str, float]:
    mod = ENGINES["v7"]
    out = {}
    for p in PITCHES:
        wins = 0
        for seed in range(n):
            s = mod.new_match("x", {"id": "A", "name": "A", "players": mod.squad("A", seed)},
                              {"id": "B", "name": "B", "players": mod.squad("B", seed + 1)}, seed)
            apply_pitch(mod, s, p)
            mod.play(s)
            wins += s["winner"] == s["toss"]
        out[p] = wins / n
    return out


if __name__ == "__main__":
    for mode in ("independent", "balanced"):
        r = league_sim(mode)
        print(mode, {k: round(v, 3) for k, v in r.items()})
    print("v7 toss-winner win rate by pitch (600 seeds each):", {k: round(v, 3) for k, v in toss_edge().items()})
