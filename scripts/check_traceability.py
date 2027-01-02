#!/usr/bin/env python3
"""Fail if any PRD requirement has no acceptance test or any screen has no requirement.
Reads docs/PRD_v2.0.md (T01-T92, S01-S85) plus docs/acceptance_addendum.csv (T93+).
Writes docs/traceability.csv. Static check only: it proves coverage is DEFINED, not that tests PASS."""
import csv, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
P = "(?:R|GX|ID|MK|SQ|PC|MT|TP|MI|LG|RK|EC|MN|CL|SO|EXP|NF)"
prd = (ROOT / "docs/PRD_v2.0.md").read_text(encoding="utf8").splitlines()
reqs, tests, screens = {}, {}, {}
def expand(txt):
    out = set()
    for m in re.finditer(rf"\b({P})-(\d\d)(?:\s*[–-]\s*(?:{P}-)?(\d\d))?", txt):
        a, n1, n2 = m.group(1), int(m.group(2)), m.group(3)
        for n in range(n1, int(n2) + 1 if n2 else n1 + 1):
            out.add(f"{a}-{n:02d}")
    return out
for ln in prd:
    m = re.match(rf"^\| ({P}-\d\d) \|", ln)
    if m: reqs[m.group(1)] = True
    m = re.match(r"^\| (T\d\d) \|(.*)", ln)
    if m: tests[m.group(1)] = expand(m.group(2))
    m = re.match(r"^\| (S\d\d)\b[^|]*\|(.*)", ln)
    if m: screens[m.group(1)] = expand(m.group(2))
for r in ("LG-17", "LG-18", "LG-19"): reqs[r] = True  # inline in PRD text
# Guard against vacuous passes: an empty PRD parse must fail, not pass.
assert len(reqs) >= 200 and len(screens) >= 85 and len(tests) >= 92, (len(reqs), len(tests), len(screens))
with open(ROOT / "docs/acceptance_addendum.csv", encoding="utf8") as f:
    for row in csv.DictReader(f):
        tests.setdefault(row["test_id"], set()).add(row["requirement"])
cov = {}
for t, rs in tests.items():
    for r in rs: cov.setdefault(r, []).append(t)
unknown = sorted(r for r in cov if r not in reqs)
uncovered = sorted(r for r in reqs if r not in cov)
bad_screens = sorted(s for s, rs in screens.items() if not rs)
unknown_screen_refs = sorted({r for rs in screens.values() for r in rs if r not in reqs})
with open(ROOT / "docs/traceability.csv", "w", newline="", encoding="utf8") as f:
    w = csv.writer(f); w.writerow(["requirement", "tests", "screens"])
    for r in sorted(reqs):
        w.writerow([r, " ".join(sorted(cov.get(r, []))), " ".join(sorted(s for s, rs in screens.items() if r in rs))])
print(f"requirements={len(reqs)} tests={len(tests)} screens={len(screens)}")
print(f"uncovered={uncovered}\nunknown_test_refs={unknown}\nscreens_without_reqs={bad_screens}\nunknown_screen_refs={unknown_screen_refs}")
sys.exit(1 if (uncovered or unknown or bad_screens or unknown_screen_refs) else 0)
