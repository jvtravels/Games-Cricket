# Boundary Cricket Manager V3
Calibrated engineering reference for an original free multiplayer strategy-only cricket game. Not production software. Use a fresh database for V3; never reuse the older prototype DB because match replay must preserve engine weights/version.

## Run local demo
Python 3.10+; standard library only. Open a terminal in this folder:
```sh
python server.py
```
Open http://127.0.0.1:8765. Append ?manager=m2 to switch between seeded demo managers (m1–m10). Demo-only acceleration controls are provided for local testing. All player names and franchises are fictional. No real money, remote signups, sponsorships, ads or voucher redemption are connected.

## Authenticated local staging
```sh
CRICKET_DB=v3.db CRICKET_AUTH_MODE=required python server.py provision m1
CRICKET_DB=v3.db CRICKET_AUTH_MODE=required python server.py
```
Enter a unique password (at least 12 characters) at provisioning prompt. Open the localhost page and sign in as m1. Provision other demo accounts as needed. This mode rejects unauthenticated reads, ignores demo identity headers, blocks acceleration controls and developer economy route. **Never publicly expose this HTTP reference server.** Real accounts, production IAM, TLS, privacy, security audit, distributed load testing, and native UI still need implementation.

## Evidence and reproducibility
- FINAL_BUILD_SPEC.md — authoritative V3 rulebook, calibration/economy results, release gates.
- cricket-baseline.json — anonymized aggregate statistics of real IPL matches, exact source hash, season filters and sample sizes.
- cricket_data.py — extract aggregate data from Cricsheet archive. Source and attribution: https://cricsheet.org/downloads/ipl_json.zip ; ODC-BY 1.0, license included in data-license/. Data archive not bundled.
- engine.py — calibrated phase probabilities, match rules, risk and skills. Fictional player attributes are design assumptions.
- calibration-validation.json, tactical-validation.json — tested fresh synthetic seeds and paired tactics.
- economy_policy.py, role_economy.py, role-economy-validation.json — actual shared grant/supply policy, role-aware market stress tests and dual ledger reconciliation.
- server.py, recovery.py, tests/, test-results.txt — transaction, replay, auth, concurrency and recovery evidence.
- web/ — responsive local browser interface, not a visually audited native mobile build.
- SCREEN_SPEC.md, AUDIT_V2.md — all 50 screen specifications and prior audit; V3 supersedes V2 rules, numbers and statuses. TECHNICAL_SPEC.md, older economy-results.json describe prior iterations, not the final role-aware result.

```sh
python -m unittest discover -s tests -v
python cricket_data.py /path/to/ipl_json.zip > cricket-baseline.json
python -c "from calibrate import simulate; import json; print(json.dumps(simulate(1200,140000),indent=2))"
python tactical_validation.py
python role_economy.py
python recovery.py v3.db verified-backup.db
node --check web/app.js
```
The data extractor requires the Cricsheet archive. Source snapshots can change; compare hashes. No external dependencies otherwise. Use the calibrated reference as the basis for production implementation, not as a claim of a fully balanced or legally approved launch.
