# ADR 0001 — Defaults adopted by the builder (founder delegated: "take the best decision")
Date: 2026-12-30. Status: adopted, reversible, founder may override before public launch.

Adopted as written in docs/PRODUCTION_CONTRACT.md and reference/cricket-manager/FINAL_BUILD_SPEC.md:
- Android first; iOS only after Android retention and budget justify it.
- Render Singapore + Supabase Singapore; one FastAPI service + one worker, one codebase.
- Adult-only invited pilot; no minors, no external prizes.
- 28-day starter-player listing lock; 7-day invite expiry and league recruiting timeout.
- Match timing: toss 15s, over 18s, innings break 20s; outage recovery rules (10s / 10min / 24h, max 2 attempts).
- Welcome 400 credits + 250 coins; credit grant 75 per 28 days up to 700 balance (V3 supersedes the 100/1000 in AUDIT_V2).
- League and match coin-reward anti-farming caps as proposed.
- Ads, purchases, sponsors and vouchers: all feature flags default OFF; no monetization before the P2 gates.
- No retuning of V3 match probabilities. Engine v3 preserved; production wraps it as v4.

Deviation recorded: Expo routes stay in apps/mobile/src/app (Expo default) instead of apps/mobile/app/ shown in the contract. Revisit only if it causes friction.
Open item: Node must be >= 22.13 for the pinned Expo SDK (machine has 22.12.0).
