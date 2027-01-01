# Boundary

Android-first free multiplayer T20 cricket franchise manager. Read `README_FIRST.md`, `CLAUDE.md` and `docs/` before changing anything. `reference/` is frozen and read-only.

## Layout
- `apps/mobile` — Expo / React Native / TypeScript app
- `backend` — FastAPI + PostgreSQL API (and later a job worker)
- `reference` — frozen V3 prototype and evidence (do not edit)
- `docs` — production contract, phases, screen matrix, release gates, status

## Commands
```bash
scripts/bootstrap                  # install deps
scripts/check                      # all checks (needs uv on PATH)
scripts/verify-reference           # baseline checksums + original tests
cd backend && ENVIRONMENT=local uv run uvicorn app.main:app --reload   # API on :8000
cd apps/mobile && npx expo start   # mobile dev server
docker compose -f infra/compose.yaml up -d db   # local Postgres (needs Docker)
```
The API treats a missing `ENVIRONMENT` as production and then refuses to start without `JWKS_URL` and
`JWT_ISSUER`. Local runs, CI and tests set `ENVIRONMENT=local` (or `test`) explicitly.
