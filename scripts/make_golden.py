"""Regenerate tests/golden/fixtures/v3_golden.json from the frozen V3 engine.
Run ONLY to add fixtures; changing an existing checksum means the engine changed and needs a new version.
Run from backend/: PYTHONPATH=. .venv/bin/python ../scripts/make_golden.py"""
import hashlib
import json
from pathlib import Path

from app.engine.v3 import engine as eng

OUT = Path(__file__).resolve().parents[1] / "backend" / "tests" / "golden" / "fixtures" / "v3_golden.json"
WANT = {"early_chase": 8, "tie": 1, "all_out": 8, "free_hit": 8, "wide_or_no_ball": 8, "chase_fail": 8}


def team(prefix: str, seed: int) -> dict:  # type: ignore[type-arg]
    return {"id": prefix, "name": prefix, "players": eng.squad(prefix, seed)}


def play(seed: int) -> dict:  # type: ignore[type-arg]
    m = eng.new_match(f"g{seed}", team("A", seed), team("B", seed + 1), seed)
    eng.play(m)
    return m


def tags(m: dict) -> list[str]:  # type: ignore[type-arg]
    a, b = m["innings"][0], m["innings"][-1]
    t = []
    if m["winner"] is None:
        t.append("tie")
    if any(i["wickets"] >= 10 for i in m["innings"]):
        t.append("all_out")
    if any(i.get("free_hit") for i in m["innings"]) or any("free" in str(e).lower() for e in m["events"][:400]):
        t.append("free_hit")
    if a["extras"] + b["extras"] > 0:
        t.append("wide_or_no_ball")
    if len(m["innings"]) == 2:
        if b["balls"] < 120 and b["runs"] > a["runs"]:
            t.append("early_chase")
        if b["runs"] <= a["runs"] and m["winner"] is not None:
            t.append("chase_fail")
    return t


def digest(m: dict) -> str:  # type: ignore[type-arg]
    return hashlib.sha256(json.dumps(m, sort_keys=True, default=str).encode()).hexdigest()


def main() -> None:
    picked: dict[int, dict] = {}  # type: ignore[type-arg]
    counts = {k: 0 for k in WANT}
    for seed in range(20000):
        m = play(seed)
        t = tags(m)
        need = [k for k in t if k in WANT and counts[k] < WANT[k]]
        if need or (len(picked) < 100 and seed % 7 == 0):
            for k in need:
                counts[k] += 1
            picked[seed] = {"seed": seed, "tags": t, "winner": m["winner"], "reason": m["reason"],
                            "runs": [i["runs"] for i in m["innings"]], "sha256": digest(m)}
        if len(picked) >= 100 and all(counts[k] >= WANT[k] for k in WANT):
            break
    OUT.write_text(json.dumps({"engine": "v3", "fixtures": list(picked.values()), "uncovered": [k for k in WANT if counts[k] < WANT[k]]}, indent=1))
    print(len(picked), "fixtures", counts)


if __name__ == "__main__":
    main()
