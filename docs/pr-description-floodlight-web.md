# Floodlight web app, backend hardening and test coverage

Branch `design/floodlight-canvas-and-web` (about 40 commits ahead of `main`). Draft for when push access exists; nothing has been pushed.

## What changed
- Web-first Expo app in `apps/boundary` with the Floodlight design, 24 wired extra screens, PWA icons, confirm steps, plain error wording, accessibility fixes.
- Backend: migrations to 0018, idempotency and ledger tests, JWT edge tests.
- CI: new `e2e-api` job (Postgres, dev server, `--live` seed). Not yet run on GitHub.
- Docs: staging runbook, economy sim report, status.

## Evidence (executed locally)
- Backend pytest 253 passed on a fresh DB; ruff and mypy clean.
- Playwright signed-in suite 11 passed; local smoke 5 passed earlier; friendly-message unit tests 4 passed.
- `tsc --noEmit` clean.

## Risks
- CI `e2e-api` unexecuted on GitHub. Docker, Render, Supabase untested. No native Android test.
- Economy sim fails affordability and top-decile gates; no values changed.
- Flags default false; no production deploy.

## Rollback
Revert the merge commit; web redeploys the previous build, API/worker the previous image. Migrations are forward-only in staging, snapshot first.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
