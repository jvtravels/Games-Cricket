"""Balancing evidence for engine v8 (spec 16). Prints realism numbers against the calibration file and the balance
gates. Run from backend/:  PYTHONPATH=. python dev/engine_v8_evidence.py [realism|balance|impact|all]

Calibration is aggregate only (Cricsheet IPL per-phase rates); squads are generated, names are fictional."""
import statistics
import sys

from app.engine.v7 import engine as e7
from app.engine.v8 import engine as e8
from tests.properties.test_balance import _boost, _phase_script_wins, _wins
from tests.properties.test_engine_realism import BASE


def realism(eng, n: int = 600) -> dict[str, float]:  # type: ignore[no-untyped-def]
    first, wickets, all_out, chases, decided, sixes, fours, extras = [], [], 0, 0, 0, 0, 0, 0
    for s in range(n):
        m = eng.new_match(f"d{s}", {"id": "A", "name": "A", "players": eng.squad("A", s)},
                          {"id": "B", "name": "B", "players": eng.squad("B", s + 9)}, 90_000 + s)
        eng.play(m)
        a, b = m["innings"]
        first.append(a["runs"])
        wickets.append(a["wickets"])
        all_out += a["wickets"] == 10
        if a["runs"] != b["runs"]:
            decided += 1
            chases += b["runs"] > a["runs"]
        for inn in m["innings"]:
            extras += inn["extras"]
            sixes += sum(x["sixes"] for x in inn["batters"].values())
            fours += sum(x["fours"] for x in inn["batters"].values())
    return {"mean": round(statistics.mean(first), 1), "sd": round(statistics.pstdev(first), 1),
            "wickets": round(statistics.mean(wickets), 2), "all_out": round(all_out / n, 3),
            "200+": round(sum(x >= 200 for x in first) / n, 3), "chase": round(chases / decided, 3),
            "sixes": round(sixes / n, 1), "fours": round(fours / n, 1), "extras": round(extras / n, 1)}


def balance(eng) -> dict[str, str]:  # type: ignore[no-untyped-def]
    adaptive = {"bat": "adaptive", "bowl": "adaptive"}
    out = {}
    w, d = _wins(adaptive, adaptive, eng)
    out["symmetry"] = f"{w}/{d} = {w / d:.3f}"
    for name, plan in {"always_attack": {"bat": "attack", "bowl": "attack"},
                       "always_safe": {"bat": "safe", "bowl": "defend"},
                       "balanced": {"bat": "balanced", "bowl": "balanced"},
                       "defend_only": {"bat": "adaptive", "bowl": "defend"}}.items():
        w, d = _wins(plan, adaptive, eng)
        out[name] = f"{w}/{d} = {w / d:.3f}"
    w, d = _phase_script_wins(eng)
    out["phase_script"] = f"{w}/{d} = {w / d:.3f}"
    w = d = 0
    for seed in range(500):
        for swap in (False, True):
            strong = {"id": "A", "name": "A", "players": _boost(eng.squad("A", seed), 5)}
            weak = {"id": "B", "name": "B", "players": eng.squad("B", seed)}
            order = (weak, strong) if swap else (strong, weak)
            m = eng.new_match(f"q{seed}{swap}", order[0], order[1], 20_000 + seed)
            eng.play(m)
            if m["winner"] is None:
                continue
            d += 1
            w += order[m["winner"]]["id"] == "A"
    out["stronger_plus5"] = f"{w}/{d} = {w / d:.3f}"
    return out


def impact(eng) -> dict[str, str]:  # type: ignore[no-untyped-def]
    adaptive = {"bat": "adaptive", "bowl": "adaptive"}
    w, d = _wins({**adaptive, "impact": "auto"}, {**adaptive, "impact": "manual"}, eng)
    a = f"{w}/{d} = {w / d:.3f}"
    w, d = _wins({**adaptive, "impact": "auto"}, {**adaptive, "impact": "auto"}, eng)
    return {"auto_vs_no_swap": a, "auto_vs_auto": f"{w}/{d} = {w / d:.3f}"}


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "all"
    if what in ("realism", "all"):
        print("real", {k: BASE.get(k) for k in ("first_mean", "first_wickets", "sixes_per_match")})
        print("v7  ", realism(e7))
        print("v8  ", realism(e8))
    if what in ("balance", "all"):
        print("v8 balance", balance(e8))
    if what in ("impact", "all"):
        print("v8 impact", impact(e8))
