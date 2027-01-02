"""Balancing evidence for engine v7 specialisations (spec section 7). Aggregate only; no real player data.

1. League totals: runs and wickets per over in each phase (overs 1-6, 7-15, 16-20), v6 vs v7, same seeds,
   adaptive plans, starter-generator squads. v7 should match v6 (the counterweight removes any drift).
2. Situational value: for each specialisation, the change in expected runs and wicket chance per ball in the
   situation it is named after, against the same player with that specialisation's effect removed.
3. Same rating, different jobs: pairs of same-rated players whose best situations differ.
`fit` refits COUNTERWEIGHT and prints it; `report` prints the evidence.
Run from backend/: PYTHONPATH=. .venv/bin/python ../scripts/specialisation_balance.py report [N]"""
import math
import sys

from app.engine.v6 import engine as v6
from app.engine.v7 import engine as v7

PH = {"P": range(6), "M": range(6, 15), "D": range(15, 20)}


def play(eng, seed: int) -> dict:  # type: ignore[no-untyped-def,type-arg]
    t = lambda p, s: {"id": f"{p}{s}", "name": p, "players": eng.squad(f"{p}{s}", s)}
    m = eng.new_match(f"b{seed}", t("A", seed), t("B", seed + 7919), seed)
    for tm in m["teams"]:
        tm["plan"]["bat"] = "adaptive"
    return eng.play(m)  # type: ignore[no-any-return]


def totals(eng, seeds: range) -> dict[str, tuple[float, float, float, float]]:  # type: ignore[no-untyped-def]
    """Per phase: runs per over, wickets per over, and their standard errors (per-match means)."""
    per: dict[str, list[tuple[float, float]]] = {k: [] for k in PH}
    for seed in seeds:
        m = play(eng, seed)
        for inn in m["innings"]:
            prev = 0
            acc = {k: [0, 0, 0] for k in PH}  # runs, wickets, overs
            for k, ov in enumerate(inn["overs"]):
                runs = int(ov["score"].split("/")[0])
                ph = "P" if k < 6 else "M" if k < 15 else "D"
                acc[ph][0] += runs - prev
                acc[ph][1] += sum(1 for o in ov["outcomes"] if o == "W")
                acc[ph][2] += 1
                prev = runs
            for ph, (r, w, o) in acc.items():
                if o:
                    per[ph].append((r / o, w / o))
    out = {}
    for ph, xs in per.items():
        n = len(xs)
        mr = sum(x for x, _ in xs) / n
        mw = sum(y for _, y in xs) / n
        sr = math.sqrt(sum((x - mr) ** 2 for x, _ in xs) / (n - 1) / n)
        sw = math.sqrt(sum((y - mw) ** 2 for _, y in xs) / (n - 1) / n)
        out[ph] = (mr, mw, sr, sw)
    return out


def fit(n: int, rounds: int = 4) -> None:
    seeds = range(1, n + 1)
    base = totals(v6, seeds)
    for _ in range(rounds):
        got = totals(v7, seeds)
        for ph in PH:
            cw = v7.COUNTERWEIGHT[ph]
            # boundaries carry most runs; nudge boundary and wicket logits by the log ratio
            cw["boundary"] = round(cw.get("boundary", 0) + 1.6 * math.log(base[ph][0] / got[ph][0]), 4)
            cw["wicket"] = round(cw.get("wicket", 0) + math.log(base[ph][1] / got[ph][1]), 4)
        print({k: dict(v) for k, v in v7.COUNTERWEIGHT.items()}, flush=True)


STATE_OVER = {"P": 2, "M": 10, "D": 17}
RUNS = [0, 1, 2, 3, 4, 6, 0, 1, 1]


def per_ball(bat: dict, bowl: dict, over: int) -> tuple[float, float]:  # type: ignore[type-arg]
    """Expected runs and wicket chance for one legal ball in a neutral mid-innings state."""
    t = lambda p: {"id": p, "name": p, "players": v7.squad(p, 1)}
    s = v7.new_match("x", t("A"), t("B"), 1)
    s["surface"] = 0
    i = v7.current(s)
    i["balls"], i["wickets"] = over * 6, 2
    w = v7.outcome_weights(s, bat, bowl, "balanced", "balanced")
    return sum(p * r for p, r in zip(w, RUNS)), w[6]


def situational(n_players: int = 4000) -> None:
    pool = [p for seed in range(n_players // 18 + 1) for p in v7.squad(f"S{seed}", seed)]
    avg_bat = next(p for p in pool if p["role"] == "Middle order" and not v7.specialisations(p)[0])
    avg_pace = next(p for p in pool if p["role"] == "Fast bowler" and not v7.specialisations(p)[1])
    avg_spin = next(p for p in pool if p["role"] == "Spinner" and not v7.specialisations(p)[1])
    print("\nSituational value (per ball, in the named situation, vs the same player with that effect removed)")
    print(f"{'specialisation':22s} {'situation':18s} {'runs/ball':>10s} {'wicket %':>9s}")
    for name, (when, against, _) in v7.BAT_EFFECTS.items():
        bats = [p for p in pool if name in v7.specialisations(p)[0]]
        bowl = avg_spin if against == "spin" else avg_pace
        over = STATE_OVER[when or "M"]
        dr = dw = 0.0
        for p in bats[:200]:
            on = per_ball(p, bowl, over)
            saved = v7.BAT_EFFECTS[name]
            v7.BAT_EFFECTS[name] = (when, against, {})
            off = per_ball(p, bowl, over)
            v7.BAT_EFFECTS[name] = saved
            dr += on[0] - off[0]
            dw += on[1] - off[1]
        k = max(1, min(200, len(bats)))
        where = {"P": "overs 1-6", "M": "overs 7-15", "D": "overs 16-20"}.get(when or "", f"vs {against}")
        print(f"{name:22s} {where:18s} {dr / k:+10.3f} {100 * dw / k:+9.2f}")
    for name, (when, _) in v7.BOWL_EFFECTS.items():
        bowls = [p for p in pool if name in v7.specialisations(p)[1]]
        over = STATE_OVER[when or "M"]
        dr = dw = 0.0
        for p in bowls[:200]:
            on = per_ball(avg_bat, p, over)
            saved = v7.BOWL_EFFECTS[name]
            v7.BOWL_EFFECTS[name] = (when, {})
            off = per_ball(avg_bat, p, over)
            v7.BOWL_EFFECTS[name] = saved
            dr += on[0] - off[0]
            dw += on[1] - off[1]
        k = max(1, min(200, len(bowls)))
        where = {"P": "overs 1-6", "M": "overs 7-15", "D": "overs 16-20"}.get(when or "", "every over")
        print(f"{name:22s} {where:18s} {dr / k:+10.3f} {100 * dw / k:+9.2f}")


def same_rating_pairs(n_players: int = 4000) -> None:
    pool = [p for seed in range(n_players // 18 + 1) for p in v7.squad(f"S{seed}", seed)]
    print("\nSame rating, different jobs (fast bowlers rated 72): runs conceded per ball by phase")
    fb = [p for p in pool if p["role"] == "Fast bowler" and p["rating"] == 72 and v7.specialisations(p)[1]]
    shown: set[tuple[str, ...]] = set()
    for p in fb:
        key = tuple(v7.specialisations(p)[1])
        if key in shown or len(shown) >= 5:
            continue
        shown.add(key)
        vals = [per_ball(avg, p, STATE_OVER[ph])[0] for ph in "PMD" for avg in [pool[3]]]
        print(f"  {', '.join(key):32s} P {vals[0]:.3f}  M {vals[1]:.3f}  D {vals[2]:.3f}")


def report(n: int) -> None:
    seeds = range(1, n + 1)
    a, b = totals(v6, seeds), totals(v7, seeds)
    print(f"League totals, {n} matches each (same seeds), per over: mean +/- 1.96 SE")
    print(f"{'phase':6s} {'v6 runs':>14s} {'v7 runs':>14s} {'v6 wkts':>14s} {'v7 wkts':>14s}")
    for ph in PH:
        r6, w6, sr6, sw6 = a[ph]
        r7, w7, sr7, sw7 = b[ph]
        print(f"{ph:6s} {r6:7.3f}+/-{1.96 * sr6:.3f} {r7:7.3f}+/-{1.96 * sr7:.3f} "
              f"{w6:7.3f}+/-{1.96 * sw6:.3f} {w7:7.3f}+/-{1.96 * sw7:.3f}")
    situational()
    same_rating_pairs()


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "report"
    n = int(sys.argv[2]) if len(sys.argv) > 2 else 1000
    (fit if mode == "fit" else report)(n)
