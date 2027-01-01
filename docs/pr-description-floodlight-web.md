## What changed
- Web-first Expo app in `apps/boundary` (Floodlight design, wired server screens, PWA icons, confirm steps, plain error wording, accessibility fixes).
- Per-club live-league limit is a setting (default 50, was 3); web first-load splash and font preload; trade top-up receive cap behind the default-off `receive_cap` flag (migration 0025).
- Backend: idempotency and ledger tests, JWT edge tests, club-name uniqueness (confusable skeleton, unique index, advisory lock), rate-limited `GET /v1/clubs/name-check`, purse grant behind the default-off `purse_grant` flag.
- Staff console foundation (ADR 0009, flag `staff_console` default off, migration 0028): `GET /staff/v1/overview` (aggregate counts, jobs, outbox, worker heartbeat, flags; no personal data). Needs the flag, a `staff_members` row and MFA (`aal2`); every denial is a 404. Reads and denials go to an append-only `staff_audit`; 30 reads per account per minute. Staff are granted or revoked only from an operator shell with a required reason (`python -m app.domains.staff.admin`). Web page `/staff/operations` (screen 50) with no link from the app and `noindex`.
- Engine v6 (flag `engine_v6`, default off, migration 0029): v5 with a platform-independent surface draw, so replays match on macOS and Linux. v3 to v5 untouched.
- Rules and process: `docs/ENGINEERING_RULES.md` (shared tree, backend and data, engine, web, honesty), `docs/TEAM_PROCESS.md` (roles, lifecycle, definition of done), a migration-chain test (single head, unique numbers).
- Web: live name availability, suggestion chips, searchable city list with "Other".
- CI: `e2e-api` job (Postgres, dev server, live seed), CORS and uv-cache fixes, mypy and tsc fixes.
- Docs: staging runbook, economy sim report, DRAFT legal notices and research (need a lawyer), status.
- This branch also carries other sessions' work (host clubs, Play now, scouting, identity, guest mode, market discovery, home desk); see `docs/status.md`.

## Evidence (executed)
- CI green on every job for 9743795 (web, backend, mobile, e2e, e2e-api, reference). The Linux run matched the 50 v6 golden hashes made on macOS.
- Flaky CI fixed at the cause: test club names were hex, and moderation read names like `Club 1cc98f964c` as "icc" (about 1 in 5,000). Fixtures now use digits; a test and rule 4 pin it.
- v6 balance gates, 500 seed pairs: side symmetry 0.476 (v5 0.486); always attack 0.270, always safe 0.102, balanced 0.307, defend-only 0.506, phase script 0.502, all within noise of v5.
- Lighthouse 12 (mobile preset, local static build of the welcome screen): performance 98, accessibility 100, best practices 100, SEO 100; LCP 1.2 s, TBT 160 ms, CLS 0.01.
- Lighthouse signed in (local API, mobile): Squad 100 / 100 / 100 (accessibility, best practices, SEO) after the fixes. Before the robots.txt fix, Market was 100 / 100 / 91 and Home 100 / 100 / 91 with label-in-name on 6 home-desk buttons (other session's work) and CLS 0.063; those two were not re-run.
- Staff console: 4 API tests pass; `/staff/operations` checked in a browser at 390 px against a local API (granted view, Refresh, denied view identical to the app's not-found page).

## Risks
- Receive cap values (600 L per 28 days) come from the simulation; flag stays off until the founder approves.
- Purse grant faucet: flag stays off until the founder approves the amount.
- Staff role model is `viewer` only; remedies and the economy lab (screen 49) are not built. MFA sign-in is untested against real Supabase.
- Signed-in Lighthouse ran against a local API, not staging; signed-in performance was not traced.
- Names are Latin-only for now; accents and non-Latin scripts are refused.
- Docker, Render and Supabase staging are untested; no native Android test; legal docs are drafts, and the 13+ gate conflicts with the DPDP child rule (recommend 18+ for India).
- Flags default false; no production deploy.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
