# Staging runbook (draft, nothing here has been run against Render or Supabase)

Status: written from a local dry run. Production deploys stay manual and need founder approval.

## What was dry-run locally (executed)

- `alembic upgrade head` on an empty PostgreSQL 16 database reached revision 0018. `downgrade -1` then `upgrade head` round-tripped.
- API (`dev.server`, local signing keys) answered `/health/live` and `/health/ready` with `ok` on the migrated database.
- Worker entrypoint `python -m app.workers.runner` started against the same database without errors.
- Web production bundle: `npm run build:web`; manifest has 192, 512 and maskable 512 icons, `theme-color`, `apple-touch-icon`; `/sw.js` and `/index.html` are `no-cache`, `/_expo/static/*` is immutable.
- Browser flows against a local API (Playwright): sign-in, squad, market, bid, buy-now with confirmation, offline banner.

## Not verified (needs accounts or Docker)

- Docker image build and `infra/compose.yaml --profile app`.
- `render.yaml` apply (`preDeployCommand: alembic upgrade head`), Singapore region, plan costs.
- Supabase Auth with real JWKS, issuer and audience; Realtime private Broadcast.
- Cloudflare Pages staging deploy workflow (manual dispatch only).
- Android install of the PWA, iOS Safari install, Lighthouse PWA audit on a real URL.

## Steps for you (founder) to stand up staging

1. Create a Supabase project in Singapore. Put the project URL, JWKS URL, issuer and audience in Render environment variables. Never in the repo or chat.
2. Create the Render service from `render.yaml`. Staging stays on the FREE plan (founder, 2027-01-01): there is no separate worker; `EMBEDDED_WORKER=true` runs the worker loop inside the one API process and keeps the service awake. Check it with `GET /health/worker` (200 with `age_seconds` under 120). Never add a separate worker or a second API instance while the flag is on. A paid plan with a separate worker needs founder approval.
3. Set `ENVIRONMENT=staging`. Leave every feature flag at its default (false). If `ENVIRONMENT` is missing the API
   assumes production, and any environment other than local/test refuses to start without `JWKS_URL` and `JWT_ISSUER`.
4. Deploy. The API pre-deploy step migrates the database. Check `/health/ready`.
5. Build the web app with `EXPO_PUBLIC_API_URL` and the Supabase public values. Deploy via the manual `deploy-web-staging` workflow.
6. Smoke: sign in, create a club, open Market, place a bid with a second account.

## Rollback

- Web: redeploy the previous build; the service worker cache name changes on every build, so clients update on next load.
- API and worker: redeploy the previous image. Migrations are forward-only in staging; take a snapshot before a migration deploy.
