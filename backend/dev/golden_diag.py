"""Read-only diagnostic: replay one golden seed, record every math.exp result as a hex float, print the hash.
Run on two platforms and diff the output files to see where they first diverge. Changes nothing."""
import hashlib
import json
import math
import platform
import sys
from pathlib import Path

from app.engine.v3 import engine as eng

seed = int(sys.argv[1]) if len(sys.argv) > 1 else 343
out = sys.argv[2] if len(sys.argv) > 2 else f"golden_diag_{seed}.txt"
calls: list[str] = []
real = math.exp


def rec(x: float) -> float:
    r = real(x)
    calls.append(f"{float(x).hex()} {r.hex()}")
    return r


eng.math = type("M", (), {k: getattr(math, k) for k in dir(math) if not k.startswith("__")})  # type: ignore[assignment]
eng.math.exp = rec  # type: ignore[attr-defined]
t = lambda p, s: {"id": p, "name": p, "players": eng.squad(p, s)}
m = eng.new_match(f"g{seed}", t("A", seed), t("B", seed + 1), seed)
eng.play(m)
h = hashlib.sha256(json.dumps(m, sort_keys=True, default=str).encode()).hexdigest()
fx = {f["seed"]: f["sha256"] for f in json.loads(Path("tests/golden/fixtures/v3_golden.json").read_text())["fixtures"]}
Path(out).write_text("\n".join(calls))
print("platform", platform.platform(), "python", sys.version.split()[0])
print("seed", seed, "exp_calls", len(calls))
print("hash    ", h)
print("expected", fx.get(seed))
print("match   ", h == fx.get(seed))
