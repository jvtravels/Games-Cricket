"""Scripted-manager grid on fresh seeds (offset 5000): win rate of phase scripts vs the adaptive default.

Run: PYTHONPATH=. python -m dev.tactics_grid. Evidence only; it is not a gate and not an optimizer."""
from app.engine.v3 import engine as e3
from app.engine.v4 import engine as e4
from app.engine.v5 import engine as e5

N, OFF = 300, 5000  # 600 matches per cell, standard error about 0.02
INT = ["attack", "balanced", "safe", "defend", "adaptive"]
def run(eng, script):
    w = d = 0
    for s in range(OFF, OFF + N):
        pa, pb = eng.squad("A", s), eng.squad("B", s)
        for swap in (False, True):
            h = {"id": "A", "name": "A", "players": pa}; a = {"id": "B", "name": "B", "players": pb}
            o = (a, h) if swap else (h, a)
            m = eng.new_match(f"g{s}{swap}", o[0], o[1], 70_000 + s)
            me = next(i for i, t in enumerate(o) if t["id"] == "A")
            while m["phase"] == "live":
                i = eng.current(m); over = i["balls"] // 6
                ph = 0 if over < 6 else (1 if over < 15 else 2)
                intent = script[0][ph] if i["bat"] == me else script[1][ph]
                eng.step_over(m, {str(me): {"intent": intent}})
            if m["winner"] is None: continue
            d += 1; w += o[m["winner"]]["id"] == "A"
    return w / d
# phase scripts: batting (pp, mid, death), bowling (pp, mid, death)
cands = {
 "bat A/B/A, bowl defend": (("attack","balanced","attack"),("defend",)*3),
 "bat A/B/A, bowl attack pp, defend rest": (("attack","balanced","attack"),("attack","defend","defend")),
 "bat B/A/A, bowl D/B/A": (("balanced","attack","attack"),("defend","balanced","attack")),
 "bat attack all, bowl defend": (("attack",)*3,("defend",)*3),
 "bat safe/balanced/attack, bowl attack/defend/attack": (("safe","balanced","attack"),("attack","defend","attack")),
 "bat adaptive, bowl D/B/D": (("adaptive",)*3,("defend","balanced","defend")),
}
for name, sc in cands.items():
    print(f"{name:55s}", *(f"{lbl}={run(e, sc):.3f}" for lbl, e in (("v3", e3), ("v4", e4), ("v5", e5))), flush=True)
