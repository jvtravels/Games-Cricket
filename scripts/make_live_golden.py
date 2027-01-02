"""Generate tests/golden/fixtures/live_golden.json: frozen live-replay hashes (toss choice x engine version x
illegal stored command). Run ONLY to add fixtures; a changed hash means replay behaviour changed and needs a new version.
Run from backend/: PYTHONPATH=. .venv/bin/python ../scripts/make_live_golden.py"""
import hashlib
import json
from pathlib import Path

from app.domains.match import live
from app.engine.v3 import engine as e

OUT = Path("tests/golden/fixtures/live_golden.json")


def origin(seed: int) -> dict:  # type: ignore[type-arg]
    def t(p: str, s: int) -> dict:  # type: ignore[type-arg]
        return {"id": p, "name": p, "players": e.squad(p, s)}

    h, a = t("A", seed), t("B", seed + 1)
    for x in (h, a):
        x["xi"], x["bench"] = e.default_lineup(x["players"])
    return {"home": h, "away": a, "plans": [{"bat": "adaptive", "bowl": "adaptive", "impact": "manual"}] * 2}


def sha(m: dict) -> str:  # type: ignore[type-arg]
    return hashlib.sha256(json.dumps(m, sort_keys=True, default=str).encode()).hexdigest()


def play(seed: int, choice: str | None, version: str, bad: bool = False) -> dict:  # type: ignore[type-arg]
    s = live._build(origin(seed), f"t{seed}", f"seed{seed}", False, choice, version)
    k = 0
    while s["phase"] == "live":
        step = {"0": {"bowler": "nobody"}} if bad and k % 3 == 0 else {}
        live._apply(s, step, version)
        k += 1
    return s


def main() -> None:
    out = []
    for v in ("v3", "v4"):
        for seed in range(1, 16):
            for ch in ("bat", "field", None):
                out.append({"engine": v, "seed": seed, "toss": ch, "bad_cmd": False, "sha256": sha(play(seed, ch, v))})
            out.append({"engine": v, "seed": seed, "toss": "bat", "bad_cmd": True,
                        "sha256": sha(play(seed, "bat", v, True))})
    OUT.write_text(json.dumps({"fixtures": out}, indent=1))
    print(len(out), "fixtures")


if __name__ == "__main__":
    main()
