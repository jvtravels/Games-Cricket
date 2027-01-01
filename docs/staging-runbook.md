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

## Backup and restore drill

`backend/dev/backup_drill.py` proves a backup can be restored and is sound. It:

1. dumps the source with `pg_dump --format=custom --schema=public`, inside a read-only REPEATABLE READ snapshot, and counts every table's rows in that same snapshot;
2. creates a NEW scratch database and restores the dump with `pg_restore --exit-on-error --single-transaction`;
3. runs `alembic current` on the copy, which must equal the repository head and the source revision;
4. compares the row counts for every table, and checks the ledger on the copy: each journal transaction sums to 0, has at least 2 entries and stays in one currency; each account balance equals the sum of its entries; no club balance is negative; each currency sums to 0 across all accounts; each club's purse escrow equals its active auction reservations plus its open trade-offer holds, and coins escrow is 0;
5. prints PASS or FAIL per step;
6. drops the scratch database.

Exit code 0 is pass, 1 is fail, 2 is refused.

Safety built in:
- It refuses a target name without the prefix `drill_` or `bt_`, a name that is not a plain identifier, a name equal to the source database, a target server that is not local (localhost, 127.0.0.1, ::1 or a unix socket), and a target that already exists. It only drops the database it created.
- The source is only read.
- Passwords reach `pg_dump` and `pg_restore` through `PGPASSWORD`, never the command line, and are masked as `***` in all output.
- Put the source URL in `BOUNDARY_DRILL_SOURCE_URL` rather than on the command line, so it stays out of shell history.

### Run it locally (executed 2027-01-01)

```
cd backend
BOUNDARY_PG_BIN=<dir with pg_dump and pg_restore> \
BOUNDARY_DRILL_SOURCE_URL='postgresql+psycopg://postgres@/bt_src?host=<socket dir>' \
  .venv/bin/python -m dev.backup_drill --target drill_local
```

`pg_dump` must be at least as new as the server (major version). It is found from `--pg-bin`, `BOUNDARY_PG_BIN`, `PATH`, or the `pgserver` pip package's `pginstall/bin`. `tests/api/test_backup_drill.py` runs the drill against the test database when the tools are available and skips with the reason otherwise.

### Run it for staging (founder, later; never restores over staging)

The target is always a scratch database on YOUR machine. Nothing is written to Supabase.

Option A, a read-only dump of staging:
1. Start a local PostgreSQL with the same or newer major version as staging (`select version()` on staging shows it). Use a `pg_dump` of at least that version.
2. In Supabase, use a database connection that suits `pg_dump`: a direct or session-mode connection, not the transaction-mode pooler (the drill uses an exported snapshot, which needs one session). Prefer a read-only role; check the current Supabase docs for how to create one.
3. Set the URL only in your shell environment, never in the repo or chat:
   `export BOUNDARY_DRILL_SOURCE_URL='postgresql+psycopg://<user>:<password>@<host>:5432/postgres?sslmode=require'`
4. Run, pointing the target at your local server:
   `.venv/bin/python -m dev.backup_drill --target drill_staging --target-server-url 'postgresql+psycopg://postgres@localhost:5432/postgres'`
   Without `--target-server-url` the drill refuses, because the default (the source server) is not local.
5. Only schema `public` (the app's tables and `alembic_version`) is dumped; Supabase's own schemas (auth, storage) are not part of this drill.
6. Keep the PASS/FAIL output (it has no passwords) in `docs/status.md`. The dump is written to a temporary folder and deleted afterwards; `--dump-file` keeps it, and then it holds player data and must not go in the repo or a shared drive.

Option B, a Supabase backup:
- Which backups exist (daily backups, point-in-time recovery, downloads) depends on the Supabase plan; check the current Supabase docs and dashboard rather than assuming.
- If the dashboard offers a downloadable backup, restore it into a LOCAL scratch PostgreSQL by following Supabase's own instructions, then run the drill with that local restore as the source and another `drill_` database as the target. This checks head, counts and ledger on the restored data.
- Never use "restore" in the Supabase dashboard on the staging project for a drill: that replaces staging's data.

Record the result in `docs/status.md`: date, source (staging read-only dump or backup name), migration head, table and row counts, the ledger line and PASS or FAIL.
