# Phase status
- Date: 2026-12-30. Phase 0 (tooling, repo, baseline): substantially complete, locally verified. Not committed (git is broken in this worktree).
- Decisions: see docs/ADR/0001-founder-delegated-defaults.md.
- Implemented: monorepo per contract layout (apps/mobile, backend with domains/engine/workers/contracts/tests skeleton, infra/, packages/contracts, docs/{ADR,runbooks,privacy}); FastAPI /health with default-off feature flags; infra/Dockerfile (non-root, shared API/worker image); infra/compose.yaml (Postgres 17); .github/workflows/ci.yml (backend with Postgres service, mobile, reference checks); scripts/{bootstrap,check,verify-reference}.
- Commands run and results (actual):
  - scripts/verify-reference: checksums OK; 30 original tests OK (Python 3.12); node --check OK
  - scripts/check: backend ruff, mypy strict, pytest (1 test) pass; mobile tsc pass, expo lint pass
  - expo-doctor: 18/18 pass
- NOT run / blocked: Docker not installed (Dockerfile and compose untested, no Postgres, no API-to-DB hello); Java, Android SDK, emulator, adb not installed (no emulator launch); CI workflow never executed; no OpenAPI export script yet; Node 22.12 < required 22.13.
- Security: no secrets in repo; feature flags default false.
- Founder review: Phase 0 gate pending. Remaining gate items need Docker + Android Studio + Node update.

## Update 2026-12-30 (engine port + balance evidence)
- Engine v3 ported byte-identical to backend/app/engine/v3 (golden parity vs reference over 300 seeds, determinism, scorecard invariants): 5 backend tests pass (executed).
- backend/tests/properties/test_balance.py (500 seed pairs, sides swapped): 2 pass (executed). Equal teams symmetric; fixed tactics (always attack/safe/balanced) all < 60% vs adaptive.
- Context-aware tactics study (session scratchpad script, not yet in repo; 600 fresh seed pairs): phase-aware script bat attack/balanced/attack + always-bowl-defend wins 69.6% vs adaptive; always-defend bowling alone 60.5%; adaptive vs adaptive 50.0%.
- FINDING / RISK: engine v3 has a dominant simple script (bowling `defend` ~ dominant) which breaks the "no guaranteed winning intent" gate. Fix requires a NEW engine version (v3 frozen) with tests and balancing evidence. Not yet done. Full write-up in Tempo Docs "08 — Tactics Study & Reference Code Review".
- Still blocked: git worktree link broken (cannot commit), Docker, Android SDK/Java, Node >= 22.13.

## Update 2026-12-30 (defend/auto ablations, executed, scratch engine copy, v3 untouched)
- Bat adaptive + always-defend vs adaptive: 61.2% baseline. Wicket-cost 2x: 58.5%, 3x: 56.3%.
- Defend pressure term on dot/boundary odds removed: 46.2%; scaled 0.3: 51.0%; 0.5: 55.6%. This term is the root cause.
- Second exploit: bat attack/balanced/attack vs adaptive bowling ~62%; auto is too passive in the powerplay.
- Risk: engine v3 still has a dominant script. v4 needed (defend ~0.3x, stronger auto, Impact quirk fix, optimizer gate test). Not started in repo.
- Details: Tempo doc "08 - Tactics Study & Reference Code Review".

## Update 2026-12-30 (rupee purse)
- ADR 0003: auction currency is a virtual rupee purse in lakh/crore (play money only). Old credit numbers x10, tiered bid step, 5% fee in whole lakh. UI mocks updated (Home, Market, Bid, Club). Backend/economy code not written yet; economy sim must be re-run before the economy gate. Legal opinion needed before public launch.

## Update 2026-12-30 (owner pricing + direct trades)
- ADR 0004: owners choose reserve, duration (2/12/24 h) and optional Buy Now; direct trades (swaps with purse top-up, or purse-for-player) with accept/decline/counter, atomic settlement, 5% fee on the purse part, weekly pair flow cap. Caps are proposals pending economy and abuse simulation.
- Canvas: Sell player and Direct trade offer storyboards added. Not yet built: trade inbox, counter flow, empty/error states.

## Update 2026-12-30 (trade states + navigation)
- Added screens: trade inbox (list, empty), trade detail (receipt, expired, counter), Sell "not tradable" state. Removed the invented "recent similar sales" hint (decision 5 in Tempo doc 09).
- League table now uses fixed-width columns.
- Expo Router wired as a Stack with routes /, /market, /squad, /leagues, /club, /live, /sell, /trade, /inbox, /trade-detail. TabBar navigates through `src/lib/nav.ts`, which the app root sets, so canvas previews never import the router. The Expo template tabs and explore screen were removed.
- Checks run: `tsc --noEmit` and `expo lint` clean. NOT yet run: a native device or emulator test, so navigation is untested at runtime.
- Still missing: sell error/loading states beyond "not tradable", trade composer error states, first-run flow, auction detail, lineup/batting order, scorecard, wallet, large-text and screen-reader checks.

## Frontend flow wiring (all 50 matrix screens)

Branch: working tree, uncommitted. Frontend only, mock data, no backend.

Done:
- `src/lib/nav.ts` navigation seam (`go`, `back`, `setNavigator`) registered only in `app/_layout.tsx`, so components never import `expo-router` (the canvas host cannot bundle it).
- `src/lib/routes.ts` holds every matrix path as `R.*`.
- Tap targets wired across Home, Market, Squad, Club, BidSheet and the 43 screens in `features/screens/*`; `Cta` and `Row2` accept `to`.
- Route files created for every matrix path (56 files under `src/app/`). Staff routes sit behind `StaffGate` (dev builds only, no in-app link). The gate is a UI stand-in, not a security control; the real gate is backend role + MFA.
- `/leagues` now renders `LeaguesHub` (matrix 21), replacing the earlier `LeaguesScreen`.

Evidence (executed): `npx tsc --noEmit` clean; `npx expo lint` no warnings; `canvas_validate` valid with 0 type errors on all six canvases.

Not done / risks:
- No unit tests exist; no native device or emulator run; routes have not been tapped through in a running app.
- Loading (`Skeleton`), empty, stale/offline, error and pending states from SCREEN_MATRIX are not yet reachable.
- Live match Bat/Bowl/Break/Toss routes are reachable by URL only; in production they are server-driven interrupts.
- `/live` (older route) still exists alongside `/matches/[id]`.
- "Credits" vs rupee wording in docs/backend still needs founder sign-off.

Rollback: delete the new route files under `src/app/` and revert `lib/nav.ts`, `lib/routes.ts` and the `to` props; no data or migrations involved.

## Update 2026-12-30 (captain and vice-captain UI)
- Added `features/squad/CaptainPicker.tsx` (UI-only mock) and canvas storyboard "Captain and vice-captain". Squad field now shows a VC badge next to C, with spoken labels.
- Logic is documented in Tempo doc 10, section 10. It is **proposed for engine v4**: v3 has no leadership concept, and nothing here affects a match yet. Needs tests and a win-probability gate (about 1.5 points) first.
- Executed: canvas screenshots of Captain and Squad rendered. `npx expo lint` printed no warnings. `npx tsc --noEmit` reports one error in the unused template file `src/components/app-tabs.web.tsx` (route `/explore`, deleted earlier). Not fixed yet. The picker is not wired to a route and has no native device test.

## Update 2026-12-30 (first-session flow)
- Added `/setup/league` (step 3 of 3), a "Your first 3 steps" card on Home for a new club, and made Home scrollable. Onboarding is now 3 steps.
- Aligned the welcome purse to ₹40 Cr (ADR 0003) in onboarding, club and the prototype session. The other session had ₹85 Cr.
- Added a matrix addendum rows 04b and 51 to 55.
- Executed: tsc and expo lint clean; canvas screenshots of 04b and Home rendered before the scroll change. Home not re-screenshotted after it. No native test.

## Update 2026-12-30 (gameplay focus)
- Wrote Tempo doc 11 "Gameplay Design: core loop, decision depth, fixes" (three clocks, dominant-choice problem, v4 fixes with gate tests, decision support, explainable results, targets to measure).
- Live screen: added a one-line "READ" situation strip (matchup, fatigue) from public state only. Compacted the layout so the lock-in and Impact buttons stay in the 780 px frame. Mock text, not computed.
- Executed: tsc and expo lint clean; Live screenshot rendered. Engine v4 not started. No gameplay logic changed.

## Update 2026-12-30 (monetization)
- Added ADR 0005 (cosmetics-only monetization, two balances in one Wallet, flags off).
- New `features/screens/shop.tsx`: Shop (starter bundle, sets, equipped/short states, earned-only item, gift), Coin packs (disabled), Earn (daily/weekly caps, video off). Routes /shop, /wallet/earn, /wallet/buy and canvas S04-S06 now use them. `club.tsx` untouched (other session).
- Executed: expo lint clean for shop.tsx; tsc shows errors only in the other session's match.tsx (isWelcomeMatch, WELCOME_BONUS_COINS undefined). Not run on device. Season purse payout still a proposal only.

## Update 2026-12-30 (purse income)
- ADR 0006 (proposed): matchday stipend, season payout, release to pool, milestones, recovery grant. Placeholder amounts, flags off, economy sim required.
- New `features/screens/purse.tsx` (Earn purse), route `/wallet/purse`, canvas S13; Wallet links to it. Executed: tsc and expo lint clean. Economy sim NOT re-run; no backend changed.

## Update 2026-12-30 (friends competition)
- ADR 0007 (proposed): friends rivalry, prestige, social cosmetic spend and gifting; paid advantage and money prizes explicitly excluded. No code changed.
- ADR 0007 addendum: friend club card shows value band and rating tier only, never players. Design only.

## Update 2026-12-30 (friends screens)
- New `features/screens/friends.tsx`: Friends (code, add, list, request), Friend club card (value band, tier, H2H, no players), Report or block. Routes /friends, /friends/card, /friends/block; canvas S14-S16. Wallet/Club has no Friends entry point yet.
- Executed: tsc and expo lint clean; S15 screenshot rendered (S14, S16 not captured). UI mock only; no backend, no device test.

## Update 2026-12-30 (friends wiring, gift, captain route)
- Club screen now links to Friends. Friend card has a rivalry strip and a Gift button. New Gift a cosmetic screen (/friends/gift, canvas S17). Captain picker now routed at /squad/captain and linked from Lineup.
- Executed: tsc and expo lint clean; S15 and S17 screenshots rendered. Club and Lineup canvases not re-captured. Backend for all of this is NOT built (phase-gated); no device test.

## Update 2026-12-30 (commentary)
- Tempo doc 12 (written feed and Sarvam audio). ADR 0008 (proposed Sarvam TTS, pre-generated clips, key server-side).
- New `features/screens/commentary.tsx`, route /commentary, canvas core-screens storyboards Commentary and CommentaryAudio. No entry point from Live yet. UI mock; no commentary engine, no Sarvam call, no key used.
- Commentary: added a working voice on/off Switch (default off, local state only, not persisted) on the Commentary screen; Settings "Sound" row now links to it as "Voice commentary". No audio is played; real preference needs a server-side setting.

## Update 2026-12-30 (experience upgrades)
- New `features/screens/experience.tsx` (UI mocks, routes at /why /practice /first-win /missed /notifications /watch /recap /offline /age /delete-account; canvas club-wallet-and-staff S18-S27): result explanation, practice over, first win, missed-match recap, notification settings (working local switches), spectate with preset reactions, season recap card, offline/error/ended state, age gate, account deletion. Weekly card added to Home.
- Executed: tsc and expo lint clean. Only a few storyboards screenshotted. Not wired into flows (no links to /why etc.). Not done: Hindi UI, large-text and screen-reader audit, any server logic.

## Update 2026-12-30 (flows wired)
- Sign in now goes to Age gate, then club setup. Result screen: "Why you won/lost" button; first-round win goes to First win. Season result: Season recap button. Settings: Notification settings, Replay practice over, Delete account. Friend card: Watch their live match. Activity: "You missed a match" row to the recap.
- Executed: tsc and expo lint clean. Not run on a device or clicked through; edited files owned by the other session (match.tsx, club.tsx, onboarding.tsx) with small additive changes.

## 2026-12-30 — Tutorial and Practice merged
- One screen now: `Tutorial` in `features/screens/onboarding.tsx`. Onboarding (`/tutorial`) finishes to sign-in; Settings replay (`/practice`) renders `<Tutorial replay />` and returns to Settings.
- Removed duplicate `PracticeOver` from `experience.tsx`; canvas S19 now renders `Tutorial replay`.
- Checks: `tsc --noEmit` and `expo lint` run after the edit. Not clicked through on a device.

## 2026-12-30 — Backend Phase 1 started (founder: "start creating backend")
- Scope this slice: DB foundations only. Alembic `0001_foundations`: accounts, clubs, ledger_accounts, journal_tx/entries (double entry), request_receipts, feature_flags (all default false).
- DB-enforced: journal must sum to zero per tx (deferred constraint trigger); club balances >= 0; purse and coins isolated by composite FK; balances change only via journal entries; journal and ledger edits/deletes/truncate rejected.
- Code: `app/core/{errors,money,clock,idempotency}.py`, `app/db.py` (retrying transaction, sorted advisory-lock protocol), `app/domains/wallet/ledger.py`.
- Evidence (executed): `pytest` 34 passed incl. 9 integration + 1 race (12 threads, one wallet, exactly 3 of 12 reserves succeed, no overspend) against REAL PostgreSQL 16.2; `ruff` and `mypy --strict` clean.
- Caveat: Docker is not installed, so Postgres was a local pgserver binary (dev-only, not in the repo). CI must provide a Postgres service; tests skip, not pass, without `BOUNDARY_TEST_DATABASE_URL`. Phase 0 gate items (Docker, emulator) are still open.
- Found: mobile `feeLakh` uses Math.round (half-up); contract says half-to-even. Backend follows the contract (fee 50 L: 2, mobile mock shows 3). Mobile mock needs aligning or the contract amending.
- Not built yet: auth/JWKS, jobs/outbox, players/lineups, auctions, /v1 routes, OpenAPI export, roles/grants split, RLS. Risks: lock matrix not yet documented; no runtime/migration role split. Rollback: `alembic downgrade base` (local only).

## 2026-12-30 — Backend: auth, /v1 skeleton, atomic club creation
- Added: JWT verification (`app/security.py`, JWKS, RS256/ES256, issuer/audience/exp/sub required, fails closed to 401); account row is the source of truth for status (suspended/deleting/deleted get 403), no role trust from claims; correlation ids; error envelope; strict DTOs.
- Routes: `GET /v1/me`, `POST /v1/clubs` (requires Idempotency-Key), `GET /v1/wallet`, `/health/live`, `/health/ready`. `scripts/export_openapi.py` writes `packages/contracts/openapi.json` (`--check` for drift).
- Club creation: one account to one club, ₹40 Cr purse and 250 coins posted once via the ledger; retry or concurrent same-key returns the same club (8 parallel requests: one club, exactly 2 welcome journal txs).
- Evidence (executed, real PostgreSQL 16.2): `pytest` 48 passed (incl. 14 API tests: invalid/expired/wrong-aud/wrong-iss/no-exp JWT denied, replay, key reuse 409, extra field 422, account isolation, suspended blocked). `ruff` and `mypy --strict` clean.
- Caveats: tests use a TEST-ONLY RSA issuer; real Supabase JWKS verification is NOT exercised yet (needs a test project). `uv.lock` is stale (added `pyjwt[crypto]`; `uv` not installed here, installed with pip into the venv). Club creation does NOT yet generate the 18-player starter roster (Phase 2), and the club name is not moderated. No rate limiting yet. CI not run.
- Rollback: revert this commit; migration unchanged since 0001.

## 2026-12-30 — Backend: job queue, outbox, worker entrypoint
- Migration `0002_jobs_outbox`: `jobs` (dedupe key unique, lease token + expiry, tries, redacted error), `outbox` (per-topic monotonic seq, lease, retry), `worker_heartbeats`.
- `app/workers/queue.py`: enqueue inside the domain tx (rolls back with it), claim via short SKIP LOCKED tx with a 60 s lease, handler effects and completion commit together and are fenced by the lease token (stale worker gets `lease_lost`, effects rolled back), backoff 1/2/4... capped 5 min with jitter, dead-letter after 8 tries (only the exception class name is stored), heartbeat extension, at-least-once outbox dispatch with the send outside any transaction. `app/workers/runner.py` (`python -m app.workers.runner`) polls 1 s busy / 5 s idle and writes a heartbeat every 15 s. `handlers.py` is an empty registry for later phases.
- Evidence (executed, real PostgreSQL 16.2): `pytest` 56 passed (8 new): dedupe + atomic enqueue, 8 threads claim 40 jobs with zero double claims, fencing, retry to dead letter, heartbeat loss, outbox redelivery after a failed send, 30 concurrent outbox writers get gapless seq 1..30. `ruff` and `mypy --strict` clean.
- Bug caught on the way: a lint autofix dropped `as err`, which would have crashed the failure path; fixed and re-tested.
- Not done: worker-stale alert (heartbeat is only written), reconcile sweeper, Broadcast sender (no Supabase project), time-sensitive priority policy, runtime/migration role split. Worker never run as a long-lived process here. CI not run.

## Phase 2 slice: players, starter roster, lineup (backend)
- Migration 0003: `players`, `lineup_members`, `player_history`, `club_secrets` (private seed). Owner-iff-owned CHECK, 0–99 attribute CHECKs, unique lineup slots.
- `create_club` now creates the 18-player V3 starter roster + default XI/bench in the same transaction as the welcome funds (retry returns the same roster; no reroll). 28-day starter lock set.
- `GET /v1/club/roster`, `GET /v1/club/lineup`; DTOs omit retire_age, seed, lock date. OpenAPI snapshot regenerated, drift check passed.
- Evidence (executed, PostgreSQL 16.2 via pgserver): pytest 61 passed; ruff clean; mypy --strict clean (engine v3 module ignored, still frozen).
- Not done: lineup PUT with expected version, training, aging, tradable-lock enforcement in trades. Rollback: alembic downgrade 0002.

## Phase 2 slice: lineup save (backend)
- `PUT /v1/club/lineup`: Idempotency-Key required; club advisory lock; `expected_roster_version` check (409 STALE_VERSION with current version); legality via frozen engine `valid_xi` plus own-squad/distinct check (422); atomic replace; `roster_version` +1. Replay returns the stored receipt.
- Evidence (executed, PostgreSQL 16.2 via pgserver): pytest 63 passed; ruff and mypy --strict clean; OpenAPI snapshot regenerated, drift check passed.
- Not done: captain/vice-captain and match plan storage, training, aging. Rollback: revert the route; no schema change.

## Phase 2 slice: weekly training (backend)
- Migration 0004: `training_xp`, `training_events` (UNIQUE(player_id, week)), `players.growth_cycle`.
- `POST /v1/players/{id}/train` (Idempotency-Key, club lock) calls the frozen V3 `train` unchanged; `GET /v1/players/{id}/training` shows per-skill XP/threshold, weekly status, next eligible time, growth in the 4-week cycle. Week = UTC Monday-start, from the DB clock. Own squad only (404 otherwise). No retire_age or potential value exposed.
- Explicit outcomes: 409 `ALREADY_TRAINED`, 409 `NO_UPGRADE_POSSIBLE` (skill at potential, or 4-growth cycle cap). Deliberate deviation from the V3 engine: those two no-op cases do NOT consume the weekly session (engine would). No gameplay numbers changed.
- Evidence (executed, PostgreSQL 16.2 via pgserver): pytest 69 passed (training test run 8x, stable); ruff and mypy --strict clean; OpenAPI snapshot regenerated, drift check passed.
- Not done: aging/retirement jobs, transfer-preserves-XP proof (needs trades), activity grant hook. Rollback: alembic downgrade 0003.

## Frontend prototype pass: end-to-end audit, dead-control sweep, local persistence (mobile)
- Journey: welcome, tutorial (selectable choices), sign-in, age gate, club setup, fixed-price starter squad draft, starter league, Home, five pinned tabs, lineup/captain, ball-by-ball welcome match, result, Why and Scorecard (read the real result), per-lot market, bid (upsert), sell, My bids/listings.
- Dead controls wired: shop (buy/equip with coins, bundle), friends (share, challenge, report, block, gift), settings toggles, support, wallet (live balances), history, league invite code, delete-account steps, recap share, inbox read state, bench-to-XI.
- Local persistence via AsyncStorage (`boundary.session.v1`) so a restart keeps the club. PROTOTYPE ONLY, not competitive truth; the server owns balances, squads and results.
- Evidence (executed): `tsc --noEmit` and `expo lint` clean after the last change. Browser (web, 390 px) spot checks of tutorial, shop buy, settings toggle, report/block, delete-account gating, wallet, history, and persistence across reload. NOT tested on a physical device. No unit tests exist for the mobile app.
- Still mock: match engine (client-side, not V3 weights; win rates are not balancing evidence), transfers, activity feed, outbid simulation. Not done: tab bar on deep screens, loading/empty/offline/error states, `/live` old screen, motion is OFF (`MOTION_ON=false`).
- Open decisions: coin entry fee needs founder "approve coin entry" (conflicts with CLAUDE.md/ADR 0005, nothing built); `MIN_AGE=13` needs legal sign-off.

### Frontend prototype pass, part 2 (mobile)
- Tab bar added to 20 deep screens (Activity, Settings, Wallet, Friends, Shop, Earn, History, Promotions, Invite, Recap and others).
- `/live` now renders the playable `LivePlay`. `Batting call`, `Bowling call`, `Innings break` and `Impact player` are now orphan prototype screens (not reachable).
- Offline banner (`OfflineBanner`, NetInfo) mounted in the root layout. NOT verified: the browser cannot simulate offline.
- Transfers and Activity are derived from local session state (squad, bids, listings, matches). Transfers "Sold" is always empty (no sale data).
- Checks executed: `npx tsc --noEmit` exit 0; `npx expo lint` no errors printed; browser check of `/activity` with no console errors.
- Still mock: match engine (not V3), outbid/won results, loading/error states, backend connection. No unit tests. Nothing tested on a physical phone.

## Phase 3 slice 3a: listing, proxy bidding, escrow (backend)
- Migration `0005_auctions` (rollback: `alembic downgrade 0004`): auctions, bid_maxima, reservations, append-only bid_history, one live listing per player (partial unique index).
- Routes: `GET /v1/market/auctions[/{id}]`, `GET /v1/me/bids`, `GET /v1/me/listings`, `POST /v1/market/auctions`, `POST .../{id}/bids`, `POST .../{id}/cancel`. All writes need `Idempotency-Key`.
- Rules enforced: proxy price formula, only the leader's maximum is escrowed, earliest wins ties, own max only rises, 22-player slot cap counting live reservations, anti-snipe +30 s capped at +120 s, no self-bid, cancel only before bids, roster must stay legal (>=16, valid XI) after listing.
- Public views never expose other bidders' maxima, leader identity or escrow.
- Fix found by the race test: the auction lock is now taken first and alone, so the leader read is stable. Before, 10 racing bidders produced 503s after 4 retries.
- Test fix: `test_outbox_sequence_atomic_and_at_least_once` now drains the outbox, because the shared test DB holds other tests' events.
- Evidence (executed, real PostgreSQL 16.2): full pytest 80 passed; auction tests 11 passed x10 runs; ruff clean; mypy clean; OpenAPI snapshot regenerated, drift check passes.
- Not done: settlement (expiry, transfer, fee burn, refunds), Buy Now, system lots, direct trades. Auctions never end yet, so escrow is never released by expiry.
- Risks: no rate limiting; the outbox has no sender yet; the fee-rounding mismatch with the mobile mock is still open.

## Phase 3 slice 3b: auction settlement (backend)
- No new migration. `app/domains/market/settlement.py`: `settle_auction` (idempotent, atomic), `handle_settle` (job `auction.settle`, registered in `HANDLERS`), `settle_due` (worker sweeper every 30 s, one transaction per auction).
- Listing enqueues `settle:{id}:0` for the end time. If anti-snipe moved the end, the handler re-enqueues itself for the new end.
- Sale posts ONE balanced ledger transaction: buyer escrow out, refund of (max - price) to the buyer, seller credited price - fee, fee to the `market_fee` burn account. The player moves with XP/age/id intact, `player_history` is written, the seller's saved lineup is rebuilt with the frozen engine default if the player was in it, and both rosters' `roster_version` bump.
- No bids: auction expires. Unsafe at settle time (player gone, buyer squad full, seller squad would be invalid): auction is cancelled and escrow released, nothing else moves.
- Lock convention for all auction writers: auction lock first and alone, then the rest in one sorted call. I corrected a wrong comment: advisory locks sort by hashed key, not by kind. Cancel now follows the same convention. Deadlocks are retried by `run_in_transaction`.
- Evidence (executed, real PostgreSQL 16.2): full pytest 86 passed; settlement tests 6 passed x5 runs; ruff clean; mypy clean; OpenAPI drift check passes (no route changes).
- Covered: sale money/fee/transfer/lineup, no-bid expiry, cancel+refund on unsafe state, full-squad buyer refund, job reschedule on extension, 6 concurrent settlements giving exactly one sale, global purse sum stays 0.
- NOT done: the 45-minute pending lock for players in an active match (needs the match phase), Buy Now, system lot feeder, direct trades, notifications sender (outbox events are written, nothing sends them), the worker has still never run as a long-lived process.
- Rollback: revert the commit; no schema change. Sold players stay with their new owners (ledger is immutable).

## Phase 3 slice 3c — Buy Now + system lot feeder
- **Built:** migration 0006 (`auctions.buy_now_lakh`, `market_cycles`, pool index); `POST /v1/market/auctions/{id}/buy-now` (escrowed bid at the owner's fixed price, then normal settlement, one transaction; only before the first bid; self-buy 403); `NewListing.buy_now_lakh` (> reserve, <= 200 Cr, peer only); system lot feeder (`market.feed` job every 15 min, deduped per bucket); system-lot sales burn the full price into `system_lot_sink`.
- **Evidence (executed, real PostgreSQL 16.2):** full pytest 93 passed; ruff clean; mypy strict clean (38 files); OpenAPI export + drift check pass. New tests: Buy Now validation, instant sale with money conservation and idempotent replay, rejection after a bid / self / no funds / no Buy Now, feeder quota + open cap, role rotation, system sale burn and player assignment, pool reuse before minting.
- **Deviation / risk:** quota policy is simplified (45% of free slots, capped at 60%, batch 8, max 40 open, pool 30); the contract's net-issuance feedback is not implemented. Role rotation is by lowest open supply only. Feeder and worker have not run as a long-lived process. Pool trim archives players as `released`.
- **Not covered:** concurrent feeder runs rely on the `market:cycle` advisory lock (not stress-tested); Buy Now race against a simultaneous first bid is serialized by the auction lock but not separately race-tested.
- **Rollback:** `alembic downgrade 0005` (drops buy_now column, `market_cycles`, pool index); remove `market.feed` from handlers.
- **Next:** direct trades (ADR 0004) and player release.

## Phase 3 slice 3d — Direct trades (ADR 0004)
- **Built:** migration 0007 (`trade_offers`, `trade_items` with a partial unique index so a player sits in one open offer, append-only `trade_receipts`); `GET /v1/trades`, `GET /v1/trades/{id}`, `POST /v1/trades` (offer), `/accept`, `/decline`, `/cancel`, `/counter`. 1-for-1 up to 2-for-2 plus proposer-paid top-up, or pure purse-for-player. Proposer escrows top-up + 5% fee at offer time; accept pays the top-up and burns the fee (`trade_fee` account); decline/cancel/expire/counter release it. Expiry 24 h via worker sweeper `expire_due` (30 s). Accepting an expired offer closes it as expired, never executes it. Listing now refuses a player in an open offer, and offers refuse listed players. Caps: pair weekly top-up flow 15 Cr, 5 offers per proposer per 24 h. Squad of both clubs must stay 16-22 with a valid XI; lineups are rebuilt and roster versions bumped.
- **Evidence (executed, real PostgreSQL 16.2):** full pytest 100 passed (7 new trade tests, stable x3); ruff clean; mypy strict clean (39 files); OpenAPI export + drift check pass. Covered: swap with top-up (money, receipt, immutability, global purse sum 0, idempotent replay), decline/cancel escrow release, validation and player locks vs auctions, counter flow, expiry, caps, outsider 404, 6 concurrent accepts -> exactly one execution.
- **Risks / gaps:** no live-match lock (no match tables yet); no per-offer expiry job (sweeper only); no club directory/search endpoint, so recipients are addressed by club id; offers count toward the daily cap even when cancelled; fee is 5% of the top-up only; collusion detection and the economy simulation with trades are not done; concurrent offer-vs-listing race is covered by the shared player lock but not race-tested.
- **Rollback:** `alembic downgrade 0006`; remove trade routes and the `expire_due` call in the runner.
- **Next:** player release, club directory for trade targets, then Phase 3 gate review.

## Phase 3 slice 3e — Player release + club directory
- **Built:** `POST /v1/club/players/{id}/release` (body `{confirm:true}`, idempotent): irreversible, no compensation; refused for listed players, players in open trades, academy cover, or when the remaining squad (excluding live listings) would drop under 16 or lack a valid XI; rebuilds the lineup, bumps roster version, writes `player_history` (reason `release`). `GET /v1/clubs/search?q=` (min 2 chars, name prefix, escapes LIKE wildcards, excludes caller, returns only id/name/city) so trade targets can be found.
- **Evidence (executed, real PostgreSQL 16.2):** full pytest 103 passed (3 new); ruff clean; mypy strict clean (40 files); OpenAPI export + drift check pass.
- **Risks / gaps:** directory has no rate limit yet (enumeration by prefix is possible; needs the rate-limiting work); no live-match guard on release (no match tables yet); released players are not re-pooled for the system feeder (they stay `released`).
- **Rollback:** remove the two routes and `release.py`; no migration.
- **Phase 3 gate:** auctions, Buy Now, settlement, system lots, trades, release done. Missing before the gate: live-match locks (Phase 5), economy simulation with trades/collusion, rate limiting, a documented lock matrix, a long-running worker soak test, CI run. Founder approval needed to start Phase 4.

## Phase 3 gate leftovers — rate limiting, lock matrix, worker process test
- **Built:** migration 0008 + `app/core/ratelimit.py` (fixed-window counters in PostgreSQL, committed in their own transaction so rejected requests still count; per account, never per token). Limits: 120 idempotent writes/min and 30 club searches/min per account; 429 `RATE_LIMITED` with `retryable` and `retry_after_s`. Worker purges old windows. `docs/lock-matrix.md` documents lock order per operation. New test starts the real worker as a separate OS process: it settled a due auction, wrote a heartbeat, and stopped on SIGTERM.
- **Evidence (executed, real PostgreSQL 16.2):** full pytest 107 passed (before the worker test was moved it ran alone: 1 passed); ruff clean; mypy strict clean (41 files).
- **Not done / risks:** club creation and the read endpoints are not rate limited; limits are global constants (not yet configuration); no IP-level limiting (needs the gateway); the worker test shares the test DB and feeds system lots while running; still no CI run, no economy simulation with trades/collusion, no live-match locks, no multi-hour soak.
- **Rollback:** `alembic downgrade 0007`; remove `hit(...)` calls.

## Phase 4 slice 4a — Leagues, seasons, membership
- **Built:** migration 0009 (`leagues`, `seasons`, `season_members`; partial unique index = one live season per league; DB trigger `season_members_guard` row-locks the season and club and rejects a full or non-recruiting season and a 4th live season per club). `app/domains/leagues/service.py` + routes: `POST /v1/leagues` (creates league + season 1, commissioner joins, invite token returned once, only its sha256 stored), `GET /v1/leagues/discover`, `GET /v1/me/leagues`, `GET /v1/seasons/{id}` and `/members`, `POST /v1/seasons/{id}/join` (public only), `/seasons/join-invite` (10/min per account), `/leave`, `/invites/rotate`, `PATCH /v1/seasons/{id}` (commissioner, only while alone). Sizes 4/6/8/10, frequency 1/2/3/7 (default 3), IANA timezone validated. Last seat sets `starts_at = now()+10 min` and writes `season.full` outbox events. Leaving clears `starts_at`; succession goes to the earliest-joined member; empty season is cancelled. Worker sweeper `cancel_due` cancels recruiting seasons past the 7-day deadline. Private seasons return 404 to non-members (no enumeration).
- **Evidence (executed, real PostgreSQL 16.2):** full pytest 120 passed (13 new: create/discover/join/fill, all four capacities, validation, private invite + rotation + expiry, succession + empty cancel, format-edit rules, 3-season cap, 8-way last-seat race = exactly 3 winners, 6-way simultaneous join cap = exactly 3, idempotent replay, timeout sweeper); ruff clean; mypy strict clean (43 files); OpenAPI export + drift check pass.
- **Not done / risks:** nothing starts a season yet (no fixtures; `starts_at` is only a marker) — slice 4b; no notification sender for `season.full`/`season.cancelled`; league names are not moderated; discover has no search/filter or pagination cursor; invite-token guess limiter is per account, not per IP; the 3-season cap counts only recruiting/active/playoffs.
- **Rollback:** `alembic downgrade 0008`; remove league routes and the `cancel_due` call in the runner.
- **Next:** 4b — fixtures, deterministic circle schedule, timezone/DST-aware 30-minute slots with clash prevention, one-live-fixture guard.

## Phase 4 slice 4b — Fixtures and scheduling
- **Built:** migration 0010 (`fixtures`, `fixture_clubs`). Deterministic circle-method round robin (6/15/28/45 fixtures for 4/6/8/10), every pair once, home/away balanced. Matchdays by frequency (1: Sat; 2: Wed+Sat; 3: Mon+Wed+Sat; 7: daily) at the commissioner's local start time, converted to UTC through `zoneinfo` (DST-aware). Slots are 30 minutes and DB-enforced: `fixture_clubs` is unique per (club, slot) across ALL seasons, slot must sit on the 30-minute grid, one live fixture per club (partial unique index, reserved for Phase 5). A clash moves the fixture forward in 30-minute steps for up to 7 days; if none is found the season is cancelled with reason `schedule_review` (explicit review, not a silent failure). Worker sweeper `start_due` starts full seasons 10+ minutes after the last seat. `GET /seasons/{id}/fixtures`, `GET /me/calendar`.
- **Evidence (executed, PostgreSQL 16.2):** pytest 12 new tests passed (circle properties for all four sizes, DST shift, full schedules through the API, two overlapping seasons with identical settings produce zero clashes, DB rejects clash/off-grid slot, exhausted calendar -> review).
- **Risks:** `schedule_review` cancels the season rather than letting the commissioner pick new times; there is no UI/API to reschedule a single fixture; matchday weekday patterns are my choice (contract does not fix them).

## Phase 4 slice 4c — Results, standings, playoffs, rewards
- **Built:** migration 0011 (`matches` immutable by trigger, `season_rewards`, `seasons.champion_club_id`). Until live decisions (Phase 5) the server plays each due fixture with the frozen V3 engine and each club's saved lineup (`mode='auto'`, seed from the OS CSPRNG, stored privately, never in a DTO). Exactly once: status flips under the season lock. A club that cannot field a legal XI makes the match a no-contest (1 point each). Standings: win 2, tie 1, no-contest 1, NRR = 6*RF/BF - 6*RA/BA compared as exact fractions, order points/NRR/wins/club UUID. Playoffs: 4 clubs -> final of top 2; 6/8/10 -> 1v4, 2v3 then final; ties use V3 Super Over, unresolved/no-contest advances the higher seed. Season completes with a champion; prizes (4: 150/60/20 ... 10: 500/200/50 lakh) minted through the ledger, once per (season, club), with anti-farming: players need >= half the opponents' real matches and max 3 paid seasons per rolling 30 days. `GET /seasons/{id}/standings`, `/bracket`, `POST /leagues/{id}/new-season` (commissioner opt-in). Worker sweeper `play_due`. Dev/test-only `POST /dev/seasons/{id}/fast-forward` (404 unless environment is local/test).
- **Evidence (executed, PostgreSQL 16.2):** full pytest 137 passed; ruff and mypy strict clean (45 files); OpenAPI drift check passes. Covered: full 4- and 8-club seasons to champion (fixture counts, ranks, point arithmetic, ordering, bracket pairings, wallet gain equals paid rewards), immutability of `matches`, second fast-forward is a no-op, 6 racing workers start and play exactly once and create one final, incomplete squad -> no-contest and unpaid reward, dev route hidden outside local/test.
- **Risks / not done:** matches are not live yet (no commands, plans or realtime: Phase 5); no caretaker policy settings; reward numbers are mine, unreviewed by the founder; NRR in the DTO is a rounded float for display only; no scorecard/commentary stored; Super Over replays are not handled beyond the no-contest fallback; rewards are not yet in the economy simulation.
- **Rollback:** `alembic downgrade 0009` removes both slices' tables (0011, 0010).

## Local dev harness (backend)
- `backend/dev/` (local/test only; refuses to start otherwise): `python -m dev.server` (runs migrations, then the API with a git-ignored throwaway RSA key as the token verifier), `python -m dev.token <name>` (bearer token), `python -m dev.smoke` (end-to-end: 4 clubs, league, fill, start, play to champion, standings, wallets). Worker: `python -m app.workers.runner`. Database: `DATABASE_URL` (see `infra/compose.yaml`).
- **Evidence (executed):** real uvicorn + real worker process against PostgreSQL 16.2: smoke printed `SMOKE OK` (7 fixtures played, champion 150 lakh, runner-up 60, others 20); no ERROR lines in API or worker logs.
- **Mobile is NOT linked yet:** `apps/mobile/src/api`, `auth`, `query` are empty; every screen still reads `features/mock/data.ts`. Linking needs Supabase Auth (founder-created project), a typed client from `packages/contracts/openapi.json`, and screen-by-screen wiring.

## Gap fixes (backend hardening batch 1)
- Name moderation (`app/core/moderation.py`): leetspeak/accent/separator-folded blocklist for staff impersonation, real league/club brands and profanity; applied to club name, city, league name and rename. 422 `INVALID` with `details.field`. First line of defence only.
- Rate limits: club creation 20/hour/account, club-scoped requests 600/min/account (Postgres counters, 429 `RATE_LIMITED`).
- `GET /health/worker`: 503 when no worker heartbeat in 120 s (`/health/ready` unchanged).
- Released players now return to `system_pool` so the feeder can relist them (previously a dead `released` state). Trade-off: pool-trim still retires surplus.
- Trade daily cap intentionally counts cancelled offers (anti-spam).
- Evidence: full pytest 155 passed on PostgreSQL 16.2, ruff clean, mypy --strict clean, OpenAPI drift check rc=0.
- Still open: in-app inbox from outbox, captain/vice + plan storage, aging/retirement job, reconcile sweeper.
- Rollback: revert the commit; no migrations were added in this batch.

## Gap fixes (backend hardening batch 2)
- Migration 0012: `inbox_cursor`, `club_tactics`, partial indexes for aging and club inbox topics.
- `GET /v1/inbox`, `POST /v1/inbox/read`: read from the outbox (`club:{id}` topic) with a whitelist of kinds and payload fields (private max bids never exposed); unread count via per-club cursor.
- `GET/PUT /v1/club/tactics`: captain, vice-captain (distinct, both in XI), bat/bowl/impact plans, optimistic version. Saved bat/bowl plans are passed to the frozen V3 engine at auto-play. **Captain/vice-captain has no simulation effect yet** (V3 has no captain concept and is frozen); the DTO says `captain_effect: false` and the app must not promise a bonus until an engine v4 ships with golden tests and balancing evidence.
- Aging/retirement (`app/domains/players/aging.py`, worker sweep): one cycle per 364 UTC days, small batches, cycle marker as idempotency key, history rows. Retirement at the private `retire_age`, deferred while listed/in an open trade/starter-locked/academy cover, no refund; nontradable academy cover of the same role is added if the squad becomes illegal.
- Reconcile sweeper: no new code needed. Worker sweeps already scan `auctions`, `trade_offers`, `fixtures` and `seasons` by due time directly, and expired job leases are reclaimed, so a lost job cannot strand work.
- Evidence: full pytest 160 passed on PostgreSQL 16.2, ruff clean, mypy --strict clean (49 files), OpenAPI drift check rc=0.
- Risks: academy cover players are not rebalanced against the economy; aging numbers use the engine's frozen v3 curve (no balancing re-run). Rollback: `alembic downgrade 0011` and revert.

## Mobile ↔ API link, first slice (local dev)
- Added `@tanstack/react-query@5.109.0` and `zod@4.6.7` (exact). New: `src/api/{config,client,schemas,hooks}.ts`, `src/auth/session.ts` (token seam; dev token only when `__DEV__`), `src/query/client.ts`, `QueryClientProvider` in `_layout.tsx`, `.env.example`.
- Wired: Club and Market resource bar read the live wallet and club from `/v1/me` + `/v1/wallet` via `useClubSummary`; sample data when `EXPO_PUBLIC_API_URL` is unset. Home, squad, auctions, leagues, match still use sample data.
- Evidence: `tsc --noEmit` and `expo lint` clean; Zod schemas parsed real responses from a live local server (`/v1/me`, `/v1/wallet`, status 200, 4000 lakh + 250 coins).
- NOT done: Supabase sign-in (needs founder-created project), writes with idempotency from UI, offline cache, no Android/device run. A rendered check on a device or emulator has not happened.

## Mobile ↔ API link, slice 2 (auctions)
- Market list reads `/v1/market/auctions` (20 s refetch, loading/error states, server-clock time left); bid sheet reads the lot, uses the server's `min_next_bid_lakh`, and places the bid via an idempotent POST with one key per tap (reused on retry, reset on a non-retryable error), then refreshes lots and wallet. Sample data when `EXPO_PUBLIC_API_URL` is unset.
- Evidence: `tsc --noEmit` and `expo lint` clean; Zod schemas parsed a real 50-lot page, a lot detail and a real bid response (200, escrow 100 lakh) from a live local server.
- NOT done: squad/lineup, my bids/listings, leagues, buy-now, sell, trades, inbox screens still on sample data; no rendered device/emulator check; no UI test.

## Mobile ↔ API link, slice 3 (leagues)
- Added Zod `Season`/`StandingRow` and hooks `useMyBids`, `useMyListings`, `useMyLeagues`, `useStandings`.
- `LeaguesScreen` (Leagues tab) reads the live league + standings when `EXPO_PUBLIC_API_URL` is set; sample table otherwise. Empty, loading and error states added.
- Checks run: `tsc --noEmit` clean, `expo lint` clean; live local server (port 8768): `/v1/me/leagues` and `/v1/seasons/{id}/standings` parsed by the Zod schemas.
- Not wired: `MyBids`/`MyListings`/`Transfers` and the league sub-screens in `features/screens/*` (owned by the other session; hooks are ready for them). Not run on a device or emulator.

## Mobile ↔ API link, slice 4 (squad)
- Zod `RosterPlayer`/`Roster`/`Lineup`, hooks `useRoster`/`useLineup`. `useXI` (`src/lib/xi.ts`) shows the server's saved XI and bench when the API is configured; sample XI otherwise. Display only: lineup edits are not yet sent (`PUT /v1/club/lineup`).
- Checks run: `tsc`, `expo lint` clean; live server (port 8769) roster and lineup parsed by the schemas.
- Slice 4b: `useSaveLineup` hook (PUT /v1/club/lineup, expected roster version, per-tap idempotency key) added and type-checked. Not yet called: the Lineup edit screen (`features/screens/squad.tsx`, other session) still edits a prototype selection by name and has no player ids, so it needs a small change to track ids before saving.
- Slice 4c: live lineup editor `features/squad/LiveLineup.tsx` (bench tap proposes a swap, Save calls `useSaveLineup`, server error and stale-version states shown). `Lineup` in `features/screens/squad.tsx` renders it when the API is configured (3-line change in the other session's file); sample editor otherwise. Live check (port 8770): a swap PUT returned 200 with roster_version 2; replaying the old version with a new key returned 409 STALE_VERSION. Not run on a device.
- Canvas fix: storyboards crashed with "No QueryClient set" once screens used react-query. `index.canvas.tsx` now wraps every storyboard in `QueryProvider` (`src/query/provider.tsx`, imported from the app so the canvas host and the app share one react-query copy). `process.env` reads are guarded for the browser. Home storyboard screenshot renders again.

## Backend: privacy (export and account deletion)
- Migration 0013 (accounts.deletion_requested_at/purge_at, check, partial index). `GET /v1/me/export` (own data only: account, club, players, ledger, own bids, listings, trades, leagues; limited to 3/hour; no seeds, tokens or other clubs' data). `POST /v1/me/delete` (idempotent, needs `confirm: true`): blocked with 409 `DELETE_BLOCKED` + `details.blockers` while the club has an open listing, an active bid, an open trade, a live match or commissions a live league; otherwise the account becomes `deleting` at once (every token refused with 403) and leaves recruiting seasons. Started seasons keep the club (caretaker).
- Worker sweep `purge_due`: after a 14-day grace, anonymises (auth subject erased, club renamed "Former club xxxx", city cleared, stored request receipts deleted). Results, ledger and auction history stay, because other clubs' records depend on them.
- Checks run: full pytest 164 passed (real PostgreSQL), ruff clean, mypy strict clean (50 files), OpenAPI drift check OK.
- Not done: restore during the grace period (support-only for now, no endpoint), notification tokens (none exist yet), retention schedule review, Supabase auth user deletion (needs the Supabase project), mobile screens wired to these routes. Founder decision: grace length (14 days proposed) and whether leaderboard names should be kept.

## Phase 5 (started): live matches backend — slice 5.1

Started on the founder's "keep going" after the Phase 5 question; the founder has not used the word "approve", so confirm at the gate.

- Migration `0014`: `live_matches` flag (default OFF), `match_attempts` (immutable origin + private seed, only progress columns move), `match_commands` and `match_overs` (append-only by trigger).
- `app/domains/match/live.py`: replay-based engine driver. State is never stored; it is rebuilt from origin + latest accepted command per club per over with the frozen V3 engine. DB-time windows (18 s over, 20 s innings break), one over per tick, windows restart from now (no fast catch-up).
- Pure command validator on the replayed state (intent, bowler, next batter, impact trial on a deep copy); no future ball is simulated for the client.
- Routes: `GET /v1/fixtures/{id}/live` (participants only, 404 for others; no seed, opponent command or plan), `POST /v1/fixtures/{id}/commands` (idempotent, over_no must equal the current over, 409 `STALE_VERSION` / `MATCH_WINDOW_CLOSED`).
- `play_fixture` starts a live attempt when the flag is on, else the unchanged auto path. Worker calls `live_due` every loop (1 s while matches are live).
- `record_result` factored out of `play_fixture`; shared by auto and live (one `matches` row, immutable).
- Lock order: season lock, then `("match", fixture)` lock.
- Evidence: 5 new tests in `tests/api/test_live_match.py`; full suite 169 passed (2 runs), ruff and mypy --strict clean, OpenAPI export + check rc=0. One earlier full run showed `test_capacity_sizes[6]` failing (422) once; it passed in 3 later full runs and alone; cause not found, treat as a possible flake.
- NOT done / risks: toss choice window (engine v3 auto-tosses), 100+ golden fixtures, worker soak with real wall-clock windows, delayed-recovery test with a stalled worker, `matches.mode='live'` rewards review, mobile live screen wiring, outbox notifications for live events, Super Over handling (check constraint allows up to 60 overs), `docs/lock-matrix.md` not yet updated.
- Rollback: flag off (new fixtures auto-play); `alembic downgrade 0013` drops the three tables (in-flight live matches would be lost; set the flag off and drain first).

## Market and economy hardening (after Phase 5 slice 5.1)
- `MATCH_LOCKED` (409): no listing and no trade offer or accept while either club has a live fixture (ADR 0004). Auction settlement now returns `deferred` and keeps the auction open while the seller is in a live match; the worker retries (also swept by `settle_due`).
- Collusion limit: `pair_flow` counts purse moved between two clubs in 7 days (sold auctions plus trade top-ups). Over 1500 lakh is refused with `TRADE_CAP` at bid time (using the minimum the bid would cost) and the sale is cancelled with a full refund at settlement (`pair_cap`). The first deal between two clubs is never blocked.
- `GET /v1/market/typical-price?player_id=`: median of the last 10 peer sales in 30 days, same role, rating within 8. Below 3 sales it returns `null`; the app must then show nothing. Aggregate only.
- Evidence: new tests for each (full suite 173 passed, ruff and mypy --strict clean, OpenAPI export + check rc=0).
- `scripts/economy_sim.py`: a deterministic faucet/sink model, NOT a market simulation, with every input marked as assumption. With the ADR 0006 faucets as proposed, average purse reaches about 5x in 13 cycles (a year) and the 5% fee absorbs about 19% of the faucets. Matchday stipend is the largest faucet. So ADR 0006 must not ship as written: it needs larger sinks (upkeep, training costs, a purse cap) or smaller faucets, then a real simulation with agents. Founder decision.
- NOT done: the weekly cap number (1500 lakh) and the typical-price window are untested guesses; no detection for alt accounts; trade suggestions on mobile are still hard-coded; Sell screen is not yet wired to the typical price; golden fixtures, stalled-worker test, toss, Super Over still open (Phase 5).
- Rollback: revert `auctions.py`, `settlement.py`, `trades.py`, contract and route additions; no migration was added.

## Mobile UI polish and logic audit (prototype, sample data)
- Screens rebuilt against approved references: Auction list and card, Bid (player detail with squad suitability and abilities), Leagues (joined list, Find/Create a league), Squad "Players" tab. Club/Squad/Market/Bid title blocks removed per founder. `HeroButton` gained `inline`/`disabled` and its label is now centred. Canvas `core-screens` regrouped into four rows (tabs, auction and selling, trade results, live match).
- Logic fixes (prototype only): duplicate ids no longer double-charged in the draft; `signSquad` idempotent; a repeat bid never lowers a private max; affordability counts the earlier reservation; bid idempotency key uses `crypto.randomUUID` and changes with the amount. Bid maths lives in `src/lib/bids.ts`.
- Checks run: `tsc --noEmit` 0 errors, `eslint src` 0 errors, `node --experimental-strip-types --test tests/logic.test.ts` 15 pass. Backend pytest without a database: 45 passed, 124 skipped (the 164+ figure above needs real PostgreSQL; not re-run here).
- Not tested: device or emulator, large text, screen reader, loading/empty/error states on most screens, bid and session flows end to end. No test runner for React Native yet (jest-expo needs approval).
- Known gaps and risks: portraits are generated emblems; attributes, POT, ages and squad counts on Squad/Bid are sample values; bid LEADING/OUTBID status is sample data; match rewards and coin spending still happen on the client (`finishMatch`, `spendCoins`) and must move to the server; coin entry fees and coin gifts/bundles await founder decision (ADR 0005); client `matchSim` is not V3.
- Rollback: all changes are uncommitted working-tree edits; revert the listed files.

### Local auction settlement (prototype, sample data)
- After each match result, `session.nextFixture()` settles open bids locally: a bid wins if its private maximum covers price plus minimum increment and fits the purse; otherwise it is released. Sample rule only: no rival ever raises. Real settlement must be server authoritative.
- Outcomes appear in Activity ("Auction won / lost"). Won players (`session.signed`) show on Squad as UNSELECTED and are included in the XI/bench builder (`buildXI` extra pool).
- Not tested: end-to-end bid then finish match on a device; only tsc/eslint and pure-logic tests were run.
- Rollback: revert `lib/session.ts`, `lib/xi.ts`, `features/screens/onboarding.tsx`, `features/squad/SquadScreen.tsx`.

### Decisions taken under founder delegation (2026-12-31)
- Economy: adopt the ADR 0006 rebalance as the working design (flag off, not built).
- Sell screen now reads the server typical price (`useTypicalPrice`); with too few sales it says so instead of showing a number. Mobile `tsc` and `expo lint` clean. Not tested on a device.
- Next phase: Phase 5 (golden fixtures, stalled-worker test, toss window, Super Over, captain/vice-captain as engine v4). Founder delegated the gate approval; each item still ships with tests first.

### Phase 5 progress: recovery and golden tests (2026-12-31)
- `tests/api/test_queue_stall.py`: a worker that stalls past its lease is reclaimed by another; the stalled one's late completion is refused (`lease_lost`) and its effect rolled back; work persists once.
- `tests/golden/test_v3_golden_fixtures.py` + `tests/golden/fixtures/v3_golden.json`: 106 frozen V3 replay hashes (early chase, tie, all-out, extras, failed chase), checked in-process and in a fresh process. Regenerate only to add: `scripts/make_golden.py`.
- Evidence: full suite 177 passed (67.5 s), ruff clean, mypy --strict clean.
- Not covered (V3 has no such behaviour, so they belong to engine v4): Super Over, toss window, captain/vice-captain, invalid Impact, command fallback. Golden fixtures for those come with v4.
- Rollback: tests and fixtures only; delete the two test files and the fixture to revert.

### Phase 5: toss window (2026-12-31)
- Migration 0015 `match_tosses`: one immutable row per match. `POST /v1/fixtures/{id}/toss {choice: bat|field}`: only the toss winner, once, inside the 15 s first window (`TOSS_WINDOW_S`); a loser gets 403, a late or repeat choice 409, an outsider 404.
- The choice is applied by restarting the first innings before any ball (no RNG drawn), so V3 stays frozen. With no choice the V3 automatic preference stands (spin: bat, otherwise field); the opponent cannot see the choice until play starts. `LiveView.toss` carries winner, `can_choose`, pitch and choice.
- Evidence: `tests/api/test_toss.py` 3 tests; full suite 180 passed (69 s), ruff, mypy --strict, OpenAPI export all clean.
- Not done: mobile toss screen (no UI yet), golden fixtures for toss choices, Super Over, captain/vice-captain.
- Rollback: drop `match_tosses` (downgrade 0015), remove route and `submit_toss`.

### Phase 5: Super Over and stuck-match guard (2026-12-31)
- V3 already settles playoff ties with a deterministic Super Over (repeat rounds until decided); league ties stay ties. `tests/golden/test_super_over.py` freezes 7 playoff-tie seeds (one needing several rounds) and checks the same ties stay ties in a league match.
- Gap found and fixed: a live match whose engine state was neither live nor complete (`needs_replay`, e.g. too few tie-break batters) would have been stuck forever with both clubs locked. `live.advance` now closes it as `no_contest`, frees both clubs and advances the season. Test written first and seen failing, then passing.
- Evidence: full suite 184 passed (92 s); mypy --strict clean; ruff clean.
- Not done: mobile display of a Super Over, captain/vice-captain (engine v4), invalid-Impact and command-fallback golden fixtures.

### Phase 5: captain/vice-captain, evidence says no effect yet (2026-12-31)
- Built `backend/app/engine/v4.py` (`apply_captaincy`): a bounded composure nudge to the XI on the snapshot, vice leads only if the captain is not in the XI, no leader returns the team unchanged (V3 golden hashes unaffected). `tests/golden/test_captaincy.py` 4 tests pass. It is **not wired** into live or auto matches and `captain_effect` stays `false`.
- Balance evidence (`scripts/captain_balance.py`, identical squads, side-swapped, ties excluded, 95% interval): with the shipped nudge (max 6) best / median / worst captain win share is 50.3 / 50.1 / 49.7 % (+/- 1.8, n=3000 each), indistinguishable from noise. Even a nudge of 20 gives 51.1 / 49.0 (+/- 1.4) and 30 gives 51.6 / 48.6.
- Finding: V3 only uses composure under a stress term, so a composure-based captain cannot be felt by players. Shipping it would mean promising a bonus the match does not deliver. Making it matter needs a different lever (for example the captain's influence on bowling changes or batting intent) and a new engine version with fresh evidence; not retuning V3.
- Mobile Captain picker copy changed to say it does not change match odds yet. Mobile tsc and expo lint clean.
- Rollback: delete `engine/v4.py`, its test and the script; revert the picker copy.

### Finding: a fixed bowling tactic dominates the adaptive default (2026-12-31)
`scripts/tactic_dominance.py` (identical squads, side-swapped, ties excluded, n about 1600 matches each, 95% interval about +/- 2.4):
- Bowling **defend** vs adaptive: **61.7%** (breaches the RELEASE_GATES "investigate any fixed policy >= 60%" line). Bowling attack 35.9%, balanced 50.0%.
- Batting: adaptive beats every fixed choice (attack 40.6%, balanced 40.0%, safe 12.5%), which is healthy.
- Meaning: in frozen V3 a player who always sets bowling to defend beats the automatic bowling choice. V3 is frozen, so this is recorded, not retuned. Any captain lever on bowling would inherit it (the captain would simply always defend), so the captain lever is paused until the bowling intents are rebalanced in a new engine version with evidence. Candidate fix to test: raise the cost of defend (smaller wicket reduction, or fewer dot-ball gains) and re-run this script until no fixed bowling policy exceeds about 55%.
- Not done: any rebalance. Needs its own version, golden fixtures and this script as the gate.

### Mobile prototype: onboarding cut down, first-time tips, state boards (2026-12-31)
- **Onboarding is now Welcome (Google or email, Terms/13+) -> Create club -> optional own squad -> Home -> one-tap "Join Starter league" on Home.** Removed screens and routes: `/sign-in`, `/setup/league`, `/tutorial`, `/practice` (and Settings "Replay practice over"). `docs/SCREEN_MATRIX.md` rows 02, 04b, 05 removed. Earlier lines in this file that mention those screens are historical. The date-of-birth step is gone, so under-18 protections have no input (open: legal sign-off on the 13+ minimum and a safe default).
- **Squad screen:** full pickable starter list with filters, "Confirm squad" and "Use recommended squad", real header, no back (club identity is permanent). The label wording for these two buttons and "Create club" was my interpretation, not confirmed.
- **First-time tips (`FirstTip`)** on Home, Auction, Squad, Leagues; dismissal stored in the prototype session flags. None on Club or the live match.
- **Canvas `core-screens`:** 116+ boards grouped into sections A to K (onboarding, Home, Squad, Auction, Trades, Leagues, Match day, Results, Club, Settings, tab states). New state boards: Home x8, Squad x3, Auction x2, Leagues x3, match results/lobby/scorecard, loading/error/offline/empty for all five tabs (`components/ui/TabStatus.tsx`), sign-in expired/offline, back after weeks away, account suspended/under review. State boards use `SessionOverride` (canvas/test only) and sample data.
- **Not wired:** the loading/error/offline/empty states and the account-locked screen are design only; the real screens still run on sample data and nothing calls the backend yet. Sign-in expired/offline messages need the auth phase.
- **Evidence (executed):** `tsc --noEmit` and `eslint src` no output; `tests/logic.test.ts` 15 pass, 0 fail; `canvas_validate` valid. Screenshots viewed for a subset of boards only. NOT run on a device. Large-text behaviour untested.
- **Open decisions (founder):** coin entry fees (conflicts with CLAUDE.md and ADR 0005/0007, nothing built), backend phase approval, jest-expo, account linking, reference image provenance.
- Not committed.

## Mobile prototype: information architecture and navigation (2026-12-31)

Navigation audit found the Club tab was an empty placeholder, so Wallet, Shop, Friends, Settings, Support, History, Promotions, Notification settings and Delete account had no entry. Fixed in the prototype (UI only, sample data, not run on a device):

- **IA:** 5 tabs. Home = next step. Auction = market, my bids, watchlist, my listings. Squad = players, lineup. Leagues = my leagues, discover, history. Club = hub for everything else.
- **Club hub** (`features/club/ClubScreen.tsx`): identity card, then My club (History, Trade offers, Sell a player), Money (Wallet, Shop, Promotions), Social (Friends), Account (Settings, Notifications, Help). Delete account is reached from Settings.
- Header purse and coins now open the Wallet.
- Player profile has a "Sell this player" button.
- Leagues "History" tab opens club history. A completed season opens Season result.
- **Still unreachable or open:** Batting order, Batting/Bowling call and Innings break are not linked from the live screen; `/offline` is not triggered by a real connection loss; staff screens need a staff-only gate; Trade offers has no unread badge.
- Not committed. Checks: `tsc` and `eslint` clean, canvas validate run, Club board viewed. Not tested on a native device.

## Engine v4 candidate: bowling "defend" rebalance (not wired)
- Finding (V3): a fixed bowling `defend` beat the adaptive default 61.7% (breaches the RELEASE_GATES 60% investigate rule).
- First attempt was wrong: defend's wicket term *lowers* wickets, so removing it made defend stronger (64.5%).
  The dominance comes from defend's dot-ball and boundary suppression.
- v4 (`app/engine/v4/engine.py`, a V3 copy; V3 stays frozen): `DEFEND_SCALE=0.35` scales defend's effect on dot/4/6.
  Sweep (n=800): scale 0.5 -> 55.2%, 0.25 -> 52.4%, 0 -> 48.2%. Chosen 0.35; n=1600: defend 52.6% +/- 1.7,
  attack 36.1%, balanced 50.0%. Batting fixed policies unchanged (attack 41.1, balanced 40.4, safe 13.0).
- Adaptive play is byte-identical to V3 (tested on 40 seeds), so v4 only changes matches with an explicit defend plan.
- Evidence: `scripts/tactic_dominance.py` (`ENGINE=v4 SCALE=.. RELIEF=..`), `tests/golden/test_v4_engine.py`
  (40 frozen fixtures, pinned constants, differs-from-V3-only-with-defend).
- NOT done: no `ENGINE_VERSION` switch or flag; live matches still replay V3. Wiring needs a default-off flag, a new
  `match_attempts.engine_version` origin value, and the old engine kept for in-flight/replay. Captain bowling lever is next.
- Rollback: delete `app/engine/v4/`, its tests/fixtures and the pyproject exclusions; nothing else references it.
- Follow-up: Lineup screen now links Batting order and Match plan; Activity links Trade offers. Checks re-run: `tsc`, `eslint`, 15 logic tests.
- Canvas: added board '0 Navigation map' (left of Onboarding) showing the tab-by-tab IA and the match-day flow.

## Auction simplified (2026-12-31, prototype UI only)

Rule: the owner lists a player with a base price. Every listing runs 24 hours. The highest bidder wins. Private maximum kept. A bid in the last 5 minutes adds 5 minutes, up to 3 times. 5% sale fee leaves the game. No bids: the player stays with the owner. No cancel after the first bid.
- Sell screen is one decision (base price). Removed: Quick/Best/custom presets, duration choice, instant-buy price, reserve.
- Lot, bid sheet, My listings, Support text updated. `Listing` is now `{ name, base, dur }`.
- **Not decided or not built:** fee rate (5%) and extension numbers need balancing evidence; minimum base price by tier, daily listing cap, system-listed free agents and lineup lock on listed players are not built; server must own the timer and the extension. The Transfers screen stays as the trade receipt. Market sort (ending soon, price, rating) kept.
- Checks: `tsc`, `eslint` clean; 15 logic tests pass; boards D2, D5, D7 viewed.

## Direct trades removed (2026-12-31, prototype UI only)
Founder decision: players move between owners only through the 24 hour auction. Removed the /trade, /inbox, /trade-detail and rival player screens, their links (Club hub, Activity, Sell, Wallet, Friends, notification settings) and canvas boards E1-E7. The rival club page stays as a read-only profile. Transfers stays as the buy/sell record (Club hub and Wallet).
**ADR 0004 (owner pricing and direct trades) is now partly superseded**: it still describes direct trades, reserve prices, 2/12/24 h durations and Buy Now. It has not been edited; the founder should approve a replacement ADR. SCREEN_MATRIX rows 51-53 were removed; PRODUCTION_CONTRACT, lock-matrix and PHASES may still mention trades. Backend has no trade code, so nothing to roll back there.

### Captain bowling lever: no measurable edge (decision: not built)
Tested six situational bowling policies a captain could "call" (chasing-rate based, phase based, wickets based, late defend),
each against plain balanced play on identical cloned squads, side-swapped, v4 engine, n=500 seeds (+/-3.1):
chase 49.0%, chase-reversed 46.9%, phase 44.0%, phase-reversed 47.2%, early-attack 42.9%, defend-from-over-16 51.6%.
Nothing beats balanced beyond noise, so a captain bowling lever would be cosmetic. The captain stays an identity/scorecard
feature and the picker copy already says it has no effect on odds. Revisit only with a new mechanic that has evidence.

### Engine v4 wired behind a default-off flag
- `app/engine/registry.py`: `engine_for(version)` and `new_match_version(conn)` (v4 only if flag `engine_v4` is on at match start).
- Migration `0016_engine_v4_flag` inserts the `engine_v4` flag (off). Live matches record the version in `match_attempts`
  (immutable origin) and ALWAYS replay with it; auto matches and `matches.engine_version` record it too.
- Tests (`tests/api/test_engine_version.py`): flag defaults off and new matches are v3; flag on starts v4 and finishes with a
  v4 result; a match in flight keeps v3 after the flag is turned on.
- Checks run: full backend suite 194 passed (57 s), ruff clean, mypy --strict clean (53 files), OpenAPI check rc=0.
- Test DB note: the scratchpad Postgres was cleared and rebuilt (pgserver in a throwaway venv); first run on a fresh DB.
- NOT done: the flag stays off. Turning it on in staging needs (a) a staging run measuring defend usage, (b) a UI
  note that "Defend" changed strength, (c) founder go-ahead. Rollback: turn the flag off; v4 matches in flight still replay v4.

## Simplification pass (2026-12-31, prototype UI only)
Based on the flow audit and web research (Top Eleven, EA FC Mobile, FM Mobile, Roth/Ockenfels soft-close auctions; some sources were design theory, not measured).
- Auction rule text: a bid in the last 5 minutes restarts a 5 minute clock (was "adds 5 minutes, up to 3 times"; capped extensions invite a final-extension snipe). Needs a hard safety cap, server enforcement and balancing evidence.
- Lineup screen: preset plan (Safe/Balanced/Attack/Adaptive) inline, other plan options under "More options", save goes straight to the lobby.
- Removed the unlinked Batting call, Bowling call and Innings break boards, screens and routes.
- Notifications reduced to My matches, My auctions, Quiet hours.
- Still open: ADR superseding 0004, backend trade/buy-now trimming, coin entry approval, backend phase approval. Checks run: tsc, eslint, 15 logic tests, canvas_validate. Not run on a native device.

### Live replay golden fixtures and the real toss screen
- `scripts/make_live_golden.py` + `tests/golden/fixtures/live_golden.json`: 120 frozen live-replay hashes (v3 and v4, toss bat /
  field / automatic, and an illegal stored command every 3rd over). `tests/golden/test_live_replay_golden.py`: coverage,
  frozen hashes, and "an illegal stored command falls back to the plan" (equal to the clean run). `tests/golden`: 20 passed.
- Mobile: `api/schemas.ts` (LiveView, LiveToss, TossOut; keys checked against openapi.json), `api/hooks.ts` (`useLiveView`
  polling 2 s, `useSubmitToss` with a per-choice idempotency key), `features/match/TossScreen.tsx`, route
  `app/matches/[id]/toss.tsx` (real screen when an API is configured, the sample `Toss` otherwise).
  The countdown is computed from the server end time corrected by the server clock; the client never decides a window.
  Shows pitch, bat/field buttons only for the winner while the window is open, waiting state for the other club, and
  "too late, the automatic choice stands" on MATCH_WINDOW_CLOSED. Moves on to the live screen once play starts.
- Checks: `npx tsc --noEmit` and `npx expo lint` clean. NOT run: any device/emulator, or the screen against a live API.
- Known: the sample `Toss` in `features/screens/match.tsx` (other session's file) still says the default is to bowl; the
  server default is the engine's automatic preference. Left for that session to align.

## Live match screen wired to the server
- `features/match/LiveServerScreen.tsx` (route `matches/[id]`, used when an API is configured; otherwise the offline prototype). Shows server score, over, server-clock countdown, bat/bowl intent, bowler picker, last over, saved call. `useSubmitCommand` posts `/v1/fixtures/{id}/commands` with an idempotency key.
- Checks run: `tsc --noEmit` and `expo lint` clean; `MatchCommandOut` keys match openapi.
- Not done: Impact substitution and next-batter picker UI (the tray is only mentioned), Super Over result screen, any device or real-API test.

- Live screen update: next-batter picker (when batting) and Impact substitution (bring on / take off, once per match, between overs) added; command body now carries `next_batter` and `impact {incoming, outgoing}`. tsc and expo lint clean. Still untested against a real API or device. Super Over result screen still open.

## Result and Super Over
- Live view now returns `reason` and `super_overs` once a match is complete (test added in `test_live_match.py`; OpenAPI regenerated). The live screen shows an inline result: won/lost/tied, the reason, and a Super Over note. No more redirect to the sample result screen.
- Checks: full backend suite 197 passed before this change; `test_live_match.py` 7 passed after; ruff, mypy, OpenAPI check clean; mobile tsc and expo lint clean.

## Friction cuts and match-day countdown (2026-12-31, prototype UI only)
- Merged "Why you won/lost" and "First win" into the Result screen (First Win badge row; actions: Back to Home, Adjust my match plan, View scorecard). Removed their screens, routes and canvas boards.
- Removed the inert "Share my win" and "Reset" buttons. Remaining disabled buttons (shop Buy, Watch, Claim voucher) are intentionally disabled behind flags.
- Home toss badge shows a countdown. Display only, from the device clock; the server decides the real toss.
- Checks run: tsc, eslint, 15 logic tests, canvas_validate. Not playtested, not run on a native device.

## Web app readiness (2026-12-31, founder approved web as first release channel)
- `app.json`: web output is now `single` (static SPA, hostable on any free static host); web name, colours and description set.
- `npm run build:web` (in apps/mobile) exports to `dist/` and links the install manifest. `public/` holds the manifest, 192/512 icons and `_redirects` (SPA fallback for Cloudflare Pages or Netlify).
- Layout is a centred phone-width column (max 480px) on wide screens.
- Verified by running the exported build in Chrome at 390px and 1280px: welcome screen loads, no console errors, manifest served. Deep link `/market` returned 200 under SPA fallback.
- CLAUDE.md sentence on web vs native updated to match the decision.
- Not done: service worker or offline cache, web push, hosting setup, backend connection (still sample data), real-phone test. Haptics are no-ops on web. A free host for the backend may sleep when idle.

## Web build and Sell wiring
- `npx expo export --platform web` completes (static export written to the scratchpad). It compiles; it has NOT been opened in a browser or tested against the API.
- Sell is wired: `useCreateListing` posts `/v1/market/auctions` (24 h, idempotency key); `squad/[playerId]/sell` uses the real roster player when an API is configured, else the sample screen. tsc and expo lint clean. Not exercised against a running API.

## Rule amendments (2026-12-31, founder delegated rule updates to the owner)
- CLAUDE.md: clarified "no minigame" (tactics and policies allowed), "real-money league entry" banned while virtual fees are allowed behind a default-off flag pending founder approval, 3-league cap removed (configurable policy), economy values must be versioned policies simulated before activation, public profiles never expose private data, design language set to the approved brief.
- docs/SCREEN_MATRIX.md: palette updated (cyan #10C8EF, gold #FFD039, no green CTA); routes 32/33/35 clarified as preferences, not manual play.
- docs/PRODUCTION_CONTRACT.md section on leagues: "3 concurrent seasons max" replaced by a configurable policy.
- Not changed: server authority, ledger and idempotency rules, no real-money features, no credit/coin conversion, phase gates. The frozen reference/ code was not touched. Code still enforces the old 3-league limit until a migration and API change land; that work is not started.

## 2026-12-31 - Master PRD v3.0 traceability and economy model (documents/scripts only; no app code changed)
- Added `docs/acceptance_addendum.csv`: 84 acceptance tests T93-T176 for requirements that had none in PRD v2.0 (T01-T92). Status of every one: **defined-not-run**.
- Added `scripts/check_traceability.py`, which writes `docs/traceability.csv`. Executed output: requirements=205 tests=176 screens=85, uncovered=[], unknown refs=[], screens without requirements=[]. Negative test (one row removed) reported uncovered=['GX-02']. This proves coverage is DEFINED, not that any test passes.
- Added `scripts/economy_model.py` (seeded, assumption-based). Output informs fee candidates only; it is not validation.
- Not done and not claimed: implementation of any T93-T176 test, CI run, device test, load test, real-player data, founder approvals.

## 2026-12-31 - Candidate web + app design canvas (design only; no app code changed)
- Canvas `tempo/designs/canvases/boundary-web-and-app`: 6 desktop frames, 7 mobile frames, 1 style guide ("Whites & Pitch", candidate).
- `canvas_validate` passed (0 type errors). Screenshots timed out (renderer had another canvas loaded), so the frames are NOT visually verified.
- D-06 (navy/cyan/gold) stays in force until the founder approves the new palette. See Master PRD v3.0 section 5.1.
- Not done: S01-S85 coverage, contrast/large-text/screen-reader checks, adoption into the app theme.

## 2026-12-31 - Design style decided: "Whites & Pitch"
- Owner decision (delegated). D-06 amended in CLAUDE.md and docs/SCREEN_MATRIX.md. Contrast computed: ink/paper 14.89, pitch/paper 7.04, white/pitch 7.93, ball/paper 4.72, white/ball 5.32, ink/bail 8.59; bail/paper 1.73 FAILS, so gold is never used for text on paper.
- App theme tokens (apps/mobile/src/theme/tokens.ts) NOT yet changed; that is Phase 0 work. Frames still not visually verified.
- 2026-12-31 follow-up: owner asked for a dark blackish background. Canvas retheme to dark base (#0B0F0D / cards #151B17 / text #EDEFE9). Computed contrast: ink/card 15.09, muted/card 6.86, pitch-text/card 9.54, white/pitch fill 4.58, white/ball 5.32. canvas_validate passed; frames still not visually verified. CLAUDE.md and SCREEN_MATRIX updated.
- 2026-12-31 follow-up 2: owner said "no green". Style renamed "Floodlight": dark base #0B0E11/#14181D, accent blue #2E6E96 (text #82C4EC), ball red live, gold = Coins/accents. Computed: white/blue 5.55, blue text/card 9.38, ink/card 15.38, muted/card 6.98. CR chip is now blue, Coins gold. canvas_validate passed; not visually verified. Master PRD D-06 text still needs the same edit (see chat).

## 2026-12-31 Floodlight second pass (candidate canvas, not product code)
- Canvas `boundary-web-and-app` restyled: neutral black #0E0F12, slate #17191E, warm white #ECE8DF primary, steel, stitch tan, leather red for live only; 6px panels, outlined chips, dashed seam dividers, condensed display face, no shadows, no uppercase labels, no middle-dot strings.
- Computed contrast (python, not an audit): ink/card 14.38, muted/card 6.49, steel/card 7.20, stitch/card 6.54, dark on warm-white 15.67, white on red 5.32.
- `canvas_validate` passed (17/17 files). Screenshots taken of MobMatch and DeskHome only; the other 12 frames are not visually verified.
- `apps/mobile/src/theme/tokens.ts` still holds the old palette (Phase 0 work). Nothing committed.

## 2026-12-31 Floodlight third pass (candidate canvas)
- Owner: "improve and use modern color". Palette now ink #0B0C12, panel #14161F, cobalt #3D63F5, amber #FFB020, coral #D93A26, hero blue #1B2557. No green.
- Added art kit (16 icons, flat illustrations, isometric SVG ground, shaded ball) and a rules frame for where 3D is allowed.
- Computed contrast (python, not an audit): white/cobalt 4.88, cobalt text/panel 8.44, text/panel 16.40, muted/panel 7.01, amber/panel 9.86, dark/amber 10.68, white/coral 4.58.
- `canvas_validate` passed (19/19 files). Screenshots viewed: Visuals, DeskLanding, MobHome, MobMatch, DeskHome. Nine other frames not viewed after this pass. Fonts still use system stacks; web fonts not loaded. Nothing committed.

## Update 2026-12-31 (web app to backend: first slice)
- Backend: CORS allowlist (`CORS_ORIGINS`, empty = none) with tests. Executed against a local Postgres (pgserver, no Docker): full backend suite 200 passed, mypy strict clean, ruff clean.
- Web: `apps/boundary/src/api/client.ts`, a Zod-validated client for me, club create, wallet, roster, lineup (Idempotency-Key on writes, bearer from a token provider). Executed against the local API with a dev token: me, create club, wallet (4000 lakh purse, 250 Coins), roster 18, lineup 11+5, PUT lineup all OK.
- NOT done: screens still read the browser game store (credits, client engine). Auction, match and league screens are not yet switched to the API. Supabase project, JWKS config and a hosted staging API do not exist yet; Render plans are paid and need founder approval. Web store model (CR) differs from the backend purse (lakh), so screens need a rewrite, not a rename.

## Update 2026-12-31 (web slice 1: club, squad, wallet from the API)
- With `EXPO_PUBLIC_API_URL` set, the web app reads server state: create club (s03, idempotent POST /v1/clubs), starting squad (s04) and Squad tab from GET /v1/club/roster, Wallet (s41) and header chip from GET /v1/wallet (purse in lakh, Coins). After sign-in the app loads /v1/me and skips club creation if a club exists. `useServer` store is read-only server state.
- Executed in a real browser against the local API (dev token, local Postgres): sign-in, create club, 18-player squad, wallet ₹40 Cr and 250 Coins, reload keeps server state, no console errors. `tsc` clean.
- NOT done: Home, Lineup/order/captain/plan, Market, Leagues, Live and Club still use the local store and engine; real Supabase sign-in untested (no project); no automated web tests; no hosted API.

## Update 2026-12-31 (web slice: server-backed screens)
- Web (Expo web / PWA) is the first release channel. Squad, market, league, live match, trades and wallet screens read and write through the API. Desktop layout (>= 900px) for Landing, Home, Market, Bid, Squad, Leagues and Live.
- Backend: `unique_names` gives each starter squad distinct display names (engine untouched); `GET /v1/clubs/{id}/players` lists another club's tradable players for the trade composer.
- Executed: backend pytest 203 passed (local Postgres), ruff and mypy strict clean (last run before the final trades endpoint: trades tests 8 passed, ruff and mypy clean after); web `tsc --noEmit` clean.
- Executed in a browser against the local API (dev token): club creation, squad, market, a real bid, league hub, Home inbox.
- NOT verified: live match, toss, over-boundary command and result screens in a browser; trades screens in a browser; real Supabase auth; hosted backend; two real players; Docker build; native Android; web automated tests. Staging (Cloudflare) still serves an older local-only build with no API.
- Scorecard: `GET /v1/fixtures/{id}/scorecard` (completed live matches, participants only, rebuilt by replay); web shows batter and bowler figures. Parsed a real response with the web Zod schema; rendering not seen in a browser. Auto-played (non-live) matches have totals only.
- Known gaps: invite-clubs screen (s24) not built; desktop versions of league discover/create/calendar/bracket not built.
- Engine v3 dominant-script finding and the economy simulation are still open.

## Update 2026-12-31 (web: remaining screens wired in local mode)
- Added local, store-bound screens for 24 routes: 07, 12, 13, 14, 16, 17, 22, 23, 24, 25, 28, 30, 32, 33, 34, 39, 42, 43, 44, 45, 46, 47, 48, 55 (apps/boundary/src/screens/extra, prefs.ts). Device-local prefs and report drafts only; no competitive state.
- Off by design (states shown, no actions): selling/listing (12, 13), training (17), Impact (34), league creation submit (23), paid store, purchases (43), offers and vouchers (45, 46), ads (44). Each needs backend, a new engine version, or founder approval first.
- Checks run (executed): tsc --noEmit clean; web build; Playwright walk of all 24 routes at 390px: none redirect, no horizontal scroll, 0 page errors. NOT run: large text, screen reader, offline, keyboard walk, 360/430 widths, server-backed variants, native Android.
- Not committed.
- Engine v4 balance evidence (executed, 500 seed pairs, sides swapped, adaptive opponent): bowling "defend" only wins 60.6% on v3 and 52.0% on v4; always-attack 33.3% on both; safe-bat plus defend 19.1% (v3) and 15.0% (v4). Guard tests added for v4 (`tests/properties/test_balance.py`, 4 passed). v4 stays behind the default-off `engine_v4` flag. NOT yet measured on v4: the phase-aware script (attack/balanced/attack batting) that won about 62% on v3 in the earlier study; `engine_v4` must stay off until that and the founder gate pass.
- Engine v4 phase-aware script (executed, 300 seed pairs, sides swapped, adaptive opponent; batting attack in overs 1-6 and 16-20, balanced 7-15, bowling defend): v3 wins 69.8%, v4 wins 63.8%. v4 only partly closes the gap. This still breaks the "no guaranteed winning intent" gate, so `engine_v4` must stay OFF. The second exploit (auto/adaptive too passive in the powerplay) is not fixed. Next: a tuned engine version (v4 is unreleased, so it may be retuned and its frozen hashes regenerated, or a v5 added) with tests and balancing evidence; needs a decision on how strong adaptive/auto should be.

## Update 2026-12-31 (CI: integration tests could skip silently)
- Finding: `ci.yml` set only `DATABASE_URL`, but tests read `BOUNDARY_TEST_DATABASE_URL`, so 138 Postgres tests would skip in CI while the job stayed green.
- Fix: CI now sets `BOUNDARY_TEST_DATABASE_URL`; `tests/conftest.py` fails (not skips) when `CI` is set and the URL is missing; added a `web` job (apps/boundary `npm ci` + `tsc`).
- Executed locally (pgserver Postgres 16): full backend suite 205 passed, 0 skipped; ruff and mypy --strict clean. With `CI=1` and no URL the tests error as intended; with the URL they pass.
- NOT executed: the workflow itself (needs a push to GitHub). Not committed.

## Update 2026-12-31 (browser verification, accessibility sweep, offline shell)
Executed against a local Postgres 16 + local API + worker + `expo export` web build (demo auth, dev token; not staging, not Supabase).
- Browser flows verified (Playwright): sign-in, club create, squad, Home, leagues hub, toss, live over command (POST commands 200, over advanced), result, scorecard, fixture lobby, season screen, market list with countdown, trades screen states, API-down error states on Home and Market.
- Fixes found by that walk: Home had no way into a live match (button added); live header said "batting first" before the toss (now "Toss pending"); unwired or unknown routes silently redirected Home (now an explicit "Not available yet" / "Page not found" state); no screen had an h1 (Phone title is now h1); 36px touch targets raised to 44px.
- Accessibility sweep, 27 routes at 360/390/430 and 180px width: 0 unnamed controls, 0 horizontal overflow, 0 images without alt, 0 targets under 44px after fixes. Keyboard tab order and Enter activation checked on Home.
- Offline: added `apps/boundary/public/sw.js` (app shell only; never caches `/v1` or cross-origin; production only, registered in `_layout.tsx`, build-stamped by `web-postbuild.js`). Offline cold load of the app now renders the shell (checked in Chromium with the network cut). The server screens still need the API, so they show their error states offline; true read-only cached data is NOT implemented.
- `tsc --noEmit` clean in apps/boundary.
Not run / still open: real screen reader and OS large-text pass; a trade offer actually sent and accepted; a won auction close; Supabase auth; hosted staging API; Docker build; the GitHub workflow itself; native Android; Playwright smoke in CI (the scripts are local only).
Owned by other work in this tree, not touched here: engine v4/v5 balancing and `backend/dev/economy_sim.py` (untracked, 6 unit tests pass); infra files (`infra/Dockerfile`, `infra/compose.yaml`, `render.yaml`) already exist and were not re-verified.
Rollback: delete `public/sw.js`, the register effect in `_layout.tsx` and the stamp lines in `web-postbuild.js`; users with an installed worker need a worker that unregisters itself, so ship that first if rolling back. Nothing is committed.
Phase gate: founder approval needed for the next phase.

## Update 2026-12-31 (offline cache, large text, flows, CI smoke tests, infra, reports)

Executed:
- Offline read-only cache (whitelisted GETs only, cleared on sign-out) with an "Offline, showing data saved <time>" banner; verified in a browser with Playwright.
- Larger-text pref (web zoom 1.3) and a tab bar that fits at 360px; no horizontal scroll across 9 routes at 360/430 (Playwright).
- Trade accept flow verified in the browser (API + dev DB). Auction list, bid, settle verified at API level with the worker; ledger sums 0 per currency, 0 unbalanced journals. Auction UI itself not browser-verified.
- Playwright smoke suite: 5 passed against a local-mode build. New CI `e2e` job; the workflow has NOT run on GitHub.
- Backend: 232 passed on a fresh DB, ruff and mypy clean. Traceability check: no uncovered requirements. No new backend tests added.
- `tsc --noEmit` clean in apps/boundary.
- Visual fixes: Elite card no longer uses amber (amber is reserved for Coins and seams); gavel icon redrawn.
- docs/economy-sim-report.md (proposals only, no values or flags changed; only the `--quick` run executed) and docs/screen-matrix-status.md (44 of 51 rows wired; s34/s43/s45/s46/s48 partial; s49/s50 staff screens not built).

Not run / open:
- Docker build, compose up and Render apply (no Docker here). Added `preDeployCommand: alembic upgrade head` and a staging deploy path fix, both unexecuted.
- API-mode browser check of the new s09/s30/s32/s33/s55 aliases.
- The ₹ glyph is not in the bundled Latin font subsets; it falls back to the system font. Not visually verified across devices.
- Trade Accept has no confirmation step before an irreversible action.
- Native Android testing, founder decisions (economy values, engine v4, staff screens, legal) remain open.

## Update 2026-12-31 (confirmations, idempotency tests, signed-in e2e, icons)

Executed:
- Confirmation step before Accept and Decline on trades and before Buy now; verified in a browser against a local API (confirm shown, Go back keeps the auction, Yes completes the purchase).
- Bid placed through the UI (200, "You are leading"); auction detail and buy-now result screens seen in the browser.
- The rupee sign now comes from a bundled Inter latin-ext subset (OFL, loaded only when needed); Chromium reported the font as loaded.
- Five new backend tests (trade offer and accept replay, key reuse with a changed body, same key from two principals, concurrent buy-now, concurrent listing). Full suite: 237 passed on a fresh database; ruff clean.
- Signed-in Playwright suite `e2e-api` (5 tests: squad, market, bid, buy-now confirm, offline banner): 5 passed locally against a local API. New CI job `e2e-api` (Postgres service, dev server, seed script); the workflow has NOT run on GitHub. Local-mode smoke suite re-run: 5 passed.
- Release dry run on an empty database: migrations to 0018, downgrade -1 then upgrade, `/health/live` and `/health/ready` ok, worker entrypoint starts. See docs/staging-runbook.md.
- PWA: replaced the stock template icon with a Floodlight mark, added a maskable icon, cache headers for fonts and icons.
- Full economy simulation (5 seeds): appended to docs/economy-sim-report.md. All 7 scenarios fail affordability and top-decile gates; conservation passes. Proposals only; nothing changed.
- Bundle measured: about 300 KB gzip entry, 250 KB common, 153 KB route chunk; no optimisation made.

Not done:
- Staff screens s49 and s50 (needs founder access rules). s34, s43, s45, s46, s48 stay partial by design (flags off or device-local).
- Docker, Render, Supabase, Lighthouse, iOS and Android install checks.
- The new icon is a simple placeholder mark, not a brand-reviewed logo.

## Update 2026-12-31 (polish batch: items 1 to 10)

Executed (output seen):
- s09 with no auction now shows "Pick an auction from Market" instead of "Request is invalid". Cancel listing has a confirm step. Squad rows open the player profile (button with a screen-reader label).
- s30 and s55 checked in a browser against a real live fixture (`dev.e2e_seed --live`, local DB only, enables `live_matches` locally): live innings, plan over, decision window. s09, s30, s32, s33, s55 gave no page errors. `s31` is not routed (404, expected).
- Accessibility pass at 390 px with reduced motion (14 screens): no unnamed buttons or inputs, no running animations, no horizontal overflow up to 200% root font size. Fixed: captain C/VC targets now 44x44, headings added on club and live match. Keyboard: first Tab lands on a squad row with a visible outline, Enter opens the profile.
- Error wording: `api/friendly.ts` maps 401, 429, 5xx, empty and raw-code messages to plain sentences (4 unit tests, passed).
- Signed-in e2e: 11 tests passed (squad, tap-through, market, bid, buy-now confirm, offline, live match, keyboard, incoming trade, league join, match plan). With a live fixture the trade accept correctly returns 409 "squad is locked while a match is live"; the test checks that. The seed is single use and the token is baked into the build, so each full run needs reseed and rebuild.
- Backend: 253 passed on a fresh `bt_test` (was 237). New: 14 JWT edge tests (alg none, HS256 with public key as secret, tampered payload, wrong key, missing sub/iss/aud, future nbf, malformed Authorization headers) and ledger invariant tests (every journal tx sums to zero per currency, every balance equals its entries, no cross-currency entries, purse and coins conserved) after auction sale, duplicate settlement and expiry. ruff and mypy clean.

Measured, then reverted:
- Route-level code splitting: `[id]` chunk 153 to 112 KB gzip but 7 group chunks added about 42 KB; first load about 705 to 671 KB (about 5%). Reverted: small gain, loading flash, the service worker may not have lazy chunks offline, hand-listed ids can drift.

Not done / still open:
- The CI `e2e-api` job (now seeds with `--live`) has not run on GitHub. `git push` returns 403 (no write access to the remote); nothing pushed, no PR opened.
- Not run this batch: local-mode `npm run e2e`, economy sim. Both unchanged by this work.
- Founder items unchanged: economy values (sim fails affordability), engine v4, staff screens s49/s50, Supabase and Render staging (paid), legal sign-off, native Android testing, ADR 0004 replacement, brand review of the icon.
- Risk: the live-match checks use a local fixture; not verified against a real staging worker.

## Update 2026-12-31 (follow-up batch: items 5 to 10 of the next-10 list)

Correction: earlier notes in this file and in chat said engine v4 "is not started" and that a dominant script remains. The repo already has a v5 candidate (commit 986b2cb, default-off `engine_v5` flag, migration 0017). Items 5 and 6 below re-checked that state instead of starting from scratch.

Executed:
- Engine tactics grid on FRESH seeds (offset 5000, 300 pairs, sides swapped, 600 matches per cell, standard error about 0.02), phase scripts vs the adaptive default. Highest win rate per engine across 6 scripts: v3 0.662, v4 0.595, v5 0.518. v5 per script: 0.517, 0.468, 0.337, 0.358, 0.267, 0.518. Script: `backend/dev/tactics_grid.py`. Limits: 6 hand-written scripts, not an optimizer search; evidence for the founder gate, not a certification. `engine_v5` stays off until the founder approves.
- Offline cold start (Playwright, service worker on, then offline, new tab per screen): squad, market, s20, s16, s41, leagues, club and s55 all render with the "Offline. Showing data saved ..." banner and no page errors. `s40` is not a routed id (404 page).
- Load measurement (Playwright, emulated 1.6 Mbps / 150 ms latency, 412 px, no service worker): first contentful paint and LCP about 4.9 s (about 5.1 s with 4x CPU slowdown), CLS 0.01. This is slow on a weak mobile connection. Code splitting only saved about 5% earlier, so the entry bundle (about 300 KB gzip) is the main cost; no fix made.
- PWA metadata: manifest has name, standalone display, start_url, 192, 512 and maskable 512 icons, theme and background colours; viewport, theme-color, apple-touch-icon, lang and description are present.
- Backend: 3 more rate-limit tests (club creation, export 3 per hour, per-account API cap). Worker queue and outbox already have tests (claim races, fencing, retry to dead letter, outbox sequence and at-least-once), so I added none there.

Not done, with reasons:
- Lighthouse itself: `lighthouse@12` reported NO_FCP (no first paint) in three headless launch modes against this build, although Playwright paints it. No Lighthouse scores exist; the measurements above are a substitute, not equivalent.
- Economy proposals: `docs/economy-sim-report.md` already holds the proposals and sensitivity runs (for example a flat 100 L grant per cycle gives affordability 0.953 and top-decile share 0.194 in the sim). Nothing is implemented: there is no policy table or grant faucet in the backend, and the amounts are a founder decision.
- Staff dashboard s49/s50: not built. It needs roles, MFA and an immutable audit trail, which is a security design that needs your access rules first.

## Update 2026-12-31 (legal research and drafts)
- Added `docs/legal/`: research summary, DRAFT privacy notice, DRAFT terms of play. All are drafts for counsel review. They are not legal advice and make no compliance claim.
- Primary statute text was NOT read (only PIB explainers and secondary summaries). Commencement dates are unconfirmed.
- Open risk 1: `MIN_AGE=13` vs DPDP under-18 parental consent (children's rules expected about May 2027). Needs a founder decision (18+, parental consent, or non-India first) and counsel sign-off. No code changed.
- Open risk 2: the default-off league joining-fee flag under the Online Gaming Act. Keep off until counsel opines.
- Placeholders still needed: company name, grievance officer, contact, retention periods, ad provider.

## Update 2026-12-31 (cycle purse grant)
Executed:
- New faucet: `purse_grant` flag (default OFF, migration 0020), policy `grant-v1` = 100 L per 28-day cycle counted from club creation on the DB clock, current cycle only (no stacking), ledger source `purse_grant` from the mint account, primary key (club, cycle) plus an advisory lock. `GET /v1/grants/status`, `POST /v1/grants/claim` (idempotent). 6 new tests passed (off by default, once per cycle, same-key replay, missed cycles do not stack, 8 concurrent claims grant once, balanced ledger and coins untouched). ruff, mypy (57 files) and the OpenAPI check are clean.
- Web: `GrantCard` on the Wallet screen, hidden while the flag is off. `npm run typecheck` clean; not run in a browser.
- Full backend run: 257 passed, 2 to 5 failures that vary between runs. `test_v1::test_accounts_are_isolated_and_names_unique` fails (duplicate club name returns 422, not 409) and comes from the uncommitted club-name work (`core/names.py`, `clubs/service.py`, migration 0019), not from this change. `test_listing_rules` passed when run alone.
- The flag must stay off: 100 L per cycle is the proposal in `docs/economy-sim-report.md`, and affordability is still below the 0.85 gate in some scenarios. Needs founder approval of the report.

## Launch market seeding (2026-12-31)
Why the deployed market showed 0 live auctions: the system lot feeder only runs inside the worker, and the free Render staging blueprint has no worker (see render.yaml). Its weekly quota is also tiny with few clubs.
Added `feeder.seed_initial_lots` and `python -m app.domains.market.seed [target]` (default 100 open system lots, 7-day duration, idempotent, role-balanced, no duplicate players, same 400 L reserve). Run it by hand against staging after migrations, like alembic. Test: `test_seed_initial_lots_fills_to_target_idempotently` (8 passed in the feeder file; ruff and mypy clean).
Not verified: running it against the live staging database (needs the founder's go-ahead and DATABASE_URL). Lots only settle with a worker running; without one, unbid lots stay open until a worker exists.

## Update 2026-12-31 (club names and home city)
- Club names: Latin letters, digits, space and `. ' & -` only (2 to 32 chars, at least 2 letters), so Cyrillic or Greek lookalikes and emoji are refused (422).
- Uniqueness uses a confusable "skeleton" (accents stripped, case, spacing and punctuation folded, digit-for-letter swaps like 0/o, repeated letters, trailing z/s). A unique index `clubs.name_skeleton` (migration 0019) enforces it; an advisory lock serialises two sign-ups racing for one name. Exact match gives 409 "taken", a lookalike gives 409 "too close". The skeleton rule is our own design, not a sourced standard.
- `GET /v1/clubs/name-check?name=` (auth needed, 60 per minute per account) returns available / taken / invalid plus up to 3 free suggestions. Club names are public by design, so enumeration risk is low; the rate limit follows common practice (e.g. GitLab limits its username check).
- Home city: searchable list of about 90 Indian cities with an "Other" free-text option; the server still validates the shape.
- Evidence (executed): backend suite 281 passed, ruff and mypy clean; migration 0019 downgrade to 0018 and upgrade to head round trip on a fresh DB; browser run against a local API checked available, lookalike (409 copy plus suggestion chips), invalid script, city "Other", no horizontal overflow at 390 px.
- Risks: names that are valid for real users but use accents or non-Latin scripts are refused for now; revisit when localisation is scoped. Existing test fixtures were changed to use letter-prefixed club names (random hex alone could be all digits).
- Rollback: `alembic downgrade 0018` drops the column and index; revert the commit.

## Cosmetic shop (2026-12-31)
Backend: migration 0022 (`shop_items`, `club_items`, `club_equipped`, flag `shop` default off), `domains/shop/service.py`, `GET /v1/shop`, `POST /v1/shop/{sku}/buy|equip` (idempotent). Eight fixed crest/banner items, 60 to 120 Coins; Coins are burned through the ledger (source `shop`). Purse untouched, no rating or tactical effect, no money purchase.
Tests: `tests/api/test_shop.py` 7 passed (off by default, catalogue, coin-only balanced ledger, replay and already-owned, insufficient funds/unknown sku, equip rules, concurrent buys charge once). Web: `ShopCard` on the Wallet screen (hidden while the flag is off).
Flag stays off: a new coin sink needs a simulation report first (rule amendment c), and prices need founder approval. Not run in a browser or on staging; migration 0022 is not applied to staging.

## Daily reward (2026-12-31)
Migration 0023 (`daily_rewards`, flag `daily_reward` default off), `wallet/daily.py` (policy `daily-v1`: 10, 10, 15, 15, 20, 20, 40 Coins over a 7-step streak that resets after a missed day and then cycles), `GET /v1/daily/status`, `POST /v1/daily/claim` (idempotent, one claim per Asia/Kolkata day on the database clock, Coins minted through the ledger, purse never touched). Tests: `tests/api/test_daily_reward.py` 7 passed. Web: `DailyCard` on Wallet (hidden while the flag is off); typecheck clean.
New Coin faucet: the flag stays off until a simulation report is approved (rule amendment c) and the founder approves the amounts. Not run in a browser or on staging; 0023 not applied there.

## Friends and compare (2026-12-31)
Migration 0024 (`friendships`, one row per unordered pair, flag `friends` default off). `domains/friends/service.py`: request a club by exact name (case-insensitive), accept, decline/cancel/remove, list, and compare. Limits: 50 friends, 20 outgoing pending. Compare works only between accepted friends and returns aggregate squad numbers only (top 11 total and average rating, squad size, days in game): no player names, no purse or Coins, no bids or tactics (rule amendment d). Strangers and pending requests get an identical 404.
Routes: `GET /v1/friends`, `POST /v1/friends/requests`, `POST /v1/friends/{club}/accept|decline|remove`, `GET /v1/friends/{club}/compare`. Tests: `tests/api/test_friends.py` 6 passed. Web: `FriendsCard` on the Club screen (hidden while the flag is off), typecheck clean.
Not done: no notification when a request arrives (the inbox sender is separate work); not run in a browser; 0024 not applied to staging.

## Coins faucet and sink arithmetic (2026-12-31, needs founder approval before flags go on)
Daily reward policy `daily-v1` pays 10,10,15,15,20,20,40 Coins over a 7-day streak: 130 Coins per full week, about 19 per day if never missed, and a missed day resets the streak to step 1 (so a casual player averages roughly 10-15 per day). Welcome grant is 250 Coins once. Shop prices run 60-120 Coins for 8 cosmetic items (all eight cost 720 Coins). A daily player therefore buys the first item in about 5 days and the full catalogue in about 7 weeks; the shop is the only Coins sink, so Coins issued stay in `shop_sink` (burn) rather than circulating. Coins have no conversion to Purse and no use in auctions, so the Purse affordability numbers in `economy-sim-report.md` are unaffected by `daily_reward` and `shop`. Only `purse_grant` (100 L per 28-day cycle) moves Purse, lifting affordability from 0.78-0.84 to about 0.91 in that report. This is arithmetic, not a simulation; a simulation run is still required before any of the three flags is switched on.

## Update 2027-01-01 (league limit, first load, golden 343, collusion limit)
- League limit: the per-club live-season cap is now the setting `max_live_seasons`, default 50 (was hard-coded 3). Tests: default is 50; a monkeypatched 3 still blocks the fourth join. Executed: backend suite 306 passed. Note: the "50 by default" request was read as this per-club limit; the user has not confirmed that reading.
- First load (web): inline font-face, font preloads and a dark boot splash before the JS arrives. Executed: e2e 9 passed. Not measured: Lighthouse or load time. Next real gain needs code splitting of screens (entry is 1.1 MB raw, 302 KB gzipped).
- Golden seed 343: Linux and macOS hashes differ by one bit (libm rounding in `random.gauss`). The fixture accepts both (`alt_sha256`); engine source unchanged. The strict fix is a new `engine_v6` with a platform-independent gauss. V4 and V5 share the same gauss.
- Collusion limit: trade top-up receive cap, 600 L per 28 days per recipient, checked on offer and accept. Flag `receive_cap`, default off (migration 0025). Values from `docs/economy-sim-report.md`; founder approval needed before the flag is on. Executed: backend suite 309 passed, mypy clean; ruff had one import-order error that was fixed afterwards and not re-run in full.

## Young-talent scouting (2027-01-01)
Migration 0026 (`scout_offers`, flag `scouting` default off). `domains/scouting/service.py`, policy `scout-v1`: one offer per club per 28-day cycle, created lazily on the database clock the first time the club asks (no worker needed). The prospect is 17-20, rated 50-62, with a private ceiling; the club sees exact current skills and a 10-point potential range placed at a random offset around the ceiling. No reroll (the same offer all cycle, declined or expired included) and no paid reveal. Accepting burns 150 L Purse through the ledger (`scout_sink`), needs a free roster slot and creates the player; declining or expiring (7 days) is free. Endpoints `GET /v1/scout`, `POST /v1/scout/{id}/accept|decline`. 11 new tests in `test_scouting.py`. It is a new player faucet plus a Purse sink, so it needs a simulation report and founder approval before the flag goes on. Academy mentorship (PC-08) and youth intake/cups (PC-09, LG-18) are still not built. Note: migration 0025 (`receive_cap_flag`) came from other work and is not applied to staging yet.

## Update 2027-01-01 (Lighthouse baseline, team process)
- Lighthouse 12 CLI, mobile preset (simulated slow 4G, CPU slowdown), home page of the production web build served locally with `serve`: Performance 98, Accessibility 100, Best practices 100, SEO 100. FCP 0.6 s, LCP 1.2 s, TBT 160 ms, CLS 0.01, 753 KiB transferred.
- Not measured: signed-in screens, a real phone on a real network, the Render-hosted build (localhost has no network latency). Re-run against staging once it exists.
- Decision: screen code splitting is not needed for the first-load target on this evidence; revisit if a signed-in screen or the staging run scores under 90.
- Added `docs/TEAM_PROCESS.md` (hats, lifecycle, definition of done) next to `docs/ENGINEERING_RULES.md`.

## Guest mode and club identity (2027-01-01)
- Guest mode: Supabase anonymous sign-in (`is_anonymous` claim). Server-side `Principal.is_guest`; `_idem_write` fails closed with 403 `GUEST_RESTRICTED` for every write except `GUEST_OPS` (tactics, inbox read, identity). Guests can create a club and read. Web: "Try it as a guest first" on the welcome screen and a `GuestCard` that upgrades via email code keeping the same user id. Needs anonymous sign-ins enabled in Supabase; CAPTCHA and 30-day guest cleanup are not built.
- Club identity (migration 0030): crest, two kit colours, kit pattern, manager avatar; free presets from server-held allow-lists, two colours must differ (DB check). `GET/PUT /v1/club/identity`; web `IdentityCard`.
- Tests: test_guest (4) and test_identity (7) pass; ruff, mypy, OpenAPI check and web typecheck clean. Not run: browser or device check, real Supabase guest sign-in.
- Tutorial checklist (`GET /v1/club/tutorial`, policy progress-v1): 7 steps (identity, lineup, tactics, train, bid, league, match), each derived from a server record (accepted request receipts, club_tactics, training_events, bid_history, season_members, matches). Read-only; a rejected write never ticks; bid/league/match show "locked" for guests. Web `TutorialCard`, hidden when all done.
- Manager profile (`GET /v1/club/profile`): reputation points from results only (win 10, tie 4, title 150, runner-up 60, season 20) with 5 label tiers, record, and 8 achievements with earned_at from the first qualifying record. No storage, so no double-award or reversal; cosmetic, no perks; no email, balance, price or transaction in the payload. Web `ProfileCard`.
- Guest guard audit: routes outside `_idem_write` are clubs create, lineup, train, account delete/cancel, friends decline and the ads callback; all act only on the guest's own club or are server callbacks. Covered by a test.
- Tests: test_progress (8) and guest (5) pass. Full suite 355 passed, 1 failed (test_platform_teams, another session's work in progress).
- Still open: guest CAPTCHA and 30-day cleanup (needs Supabase dashboard settings and a founder decision on deleting accounts), lost-email recovery (support process), Apple/password sign-in, public profile for other managers.

## Update 2027-01-01 (engine v6: platform-independent surface draw)
- New engine version v6 = v5 with the pitch surface drawn by an Irwin-Hall normal (sum of 12 `random()` values) instead of `random.gauss`, which calls libm and differs by one bit between macOS and Linux (golden seed 343). v3, v4 and v5 are untouched; the V3 weights are unchanged.
- Flag `engine_v6`, default off (migration 0029). Matches keep the version they started with. Not enabled anywhere.
- Balancing evidence (executed, 1000 seeds each, same squads): surface mean -0.000 (v5) vs -0.007 (v6), SD 0.361 vs 0.368 (3000 draws). Mean innings runs 186.6 (v5) vs 184.4 (v6), SD 38.5 vs 37.1; mean wickets 6.94 vs 6.92. The 2.2-run drop is about 1.8 standard errors, so it is borderline, not proven to be a real shift. Win shares and the tactic-dominance script were NOT re-run for v6; do that before the flag is turned on.
- Tests: 50 frozen v6 hashes (`tests/golden/fixtures/v6_golden.json`, generated on macOS; the Linux CI run is the cross-platform proof and has not happened yet), the normal's shape, flag default, and version selection. Executed locally: golden, engine-version and migration tests 32 passed before the last test was added; full backend suite 339 passed, 8 failed. The 8 failures are in other sessions' unfinished tests (`test_identity.py`, `test_platform_teams.py`), not engine code.
- Caveat: `math.exp` in the weight step could in principle also differ across libm builds; the seed 343 diagnostic showed only gauss differing. CI on Linux is the check.

## Update 2027-01-01 (engine v6 balance gates, cross-platform proof)
- Cross-platform: CI (Linux) passed the 50 v6 golden hashes generated on macOS (run on afc4b47), so the v6 stream is identical on both.
- Balance gates, executed locally, 500 seed pairs (300 for the phase script), each seed played with sides swapped. Win rate of the first plan vs the adaptive default:
  - side symmetry: v5 0.486, v6 0.476 (gate 0.45 to 0.55)
  - always attack: v5 0.271, v6 0.270; always safe: 0.102, 0.102; balanced: 0.302, 0.307
  - defend-only bowling: v5 0.497, v6 0.506; phase script: v5 0.513, v6 0.502 (gate under 0.56)
- All within noise of v5. Added `test_v6_keeps_the_v5_balance_gates` (passed, 68 s). The flag stays off; turning it on is a founder decision.

## Home dashboard desk (2027-01-01)
- `GET /v1/home/desk` (app/domains/home/desk.py), read-only and derived on the server: next match (league, stage/round, both names, opponent abbreviation, side, time, preparation status: XI, keeper, 5 bowlers, saved plan), last result, prioritised attention items each with a route (XI incomplete, no keeper, too few bowlers, outbid, leading auction ending within 60 min, no saved plan within 48 h of a match, trade offer waiting, friend request, weekly training available, key player aged 34+ rated 70+), overview (squad x/22, purse available/reserved, Coins, last-5 form, active leagues, reputation), activity timeline (acquired, sold, bid released, match result, training and attribute gains, league joined, trophy) and up to 3 optional recommendations that state their reason (spin/pace balance, backup keeper, depth, full squad, ageing core) plus quick actions.
- Privacy: only public age is used for the retirement watch (retire_age stays private); no max bids, seed or potential in the payload (tested).
- Web: Home rebuilt from the desk with an original floodlit-stadium SVG backdrop, both crests, prep chips, Prepare/Live/Result actions, attention list, overview, quick actions, suggestions and activity. The old client-marked getting-started list on Home is replaced by the server-derived `TutorialCard`.
- Tests: test_home_desk (9, including a full 4-club season for next match, result, form, activity and trophy; trades on both sides; chosen badge).

## Home gaps closed: league invitations, traded-away activity, chosen crest (2027-01-01)
- Addressed league invitations (migration 0036_league_invites, app/domains/leagues/invites.py), behind the existing `friends` flag (404 when off). A season member can invite an accepted friend into a recruiting season (private or public). Rules: no self-invites (422); non-members get 404; non-friends get 403; closed season gives 409 SEASON_CLOSED; an existing member gives 409 ALREADY_MEMBER; at most 24 pending per season; a second invite while one is pending or accepted gives 409; a declined invite can be re-sent. Accepting goes through the normal join path, so capacity and club caps still apply. Invites for cancelled, started or full seasons are hidden. Outbox `league.invited` appears in the inbox. Guests can read invites but can't send or answer them (403, not in GUEST_OPS).
- Routes: `POST /v1/seasons/{id}/invites/send`, `GET /v1/league-invites`, `POST /v1/league-invites/{id}/accept` (returns SeasonOut), `POST /v1/league-invites/{id}/decline`.
- Home desk: a `league_invite` attention item (priority 2, route leagues, with count); "Player traded away" activity (kind sold, from player_history reason=trade); `badge` (my crest and kit) and `next_match.opponent_badge`.
- Web: an invitations card at the top of Leagues (Join league / Decline); "Invite friends" inside a recruiting season with free seats; `ui/ClubBadge.tsx` draws the chosen crest, kit colours and pattern as an original SVG shield, with an accessible label. It is used on the Home hero (both clubs), in the Club header, and as a live preview in the identity card.
- Migrations: renumbered to 0035_club_identity (down 0034) and 0036_league_invites (down 0035), after another session's 0034_watch_alerts. **Don't push 0035/0036 until 0034 is on origin** (ENGINEERING_RULES rule 6). Staging is still at 0024, and the staging upgrade needs founder approval.
- Evidence (executed): test_league_invites 4 passed, test_home_desk 9 passed; full backend suite 384 passed, 0 failed; ruff, mypy (80 files) and OpenAPI --check clean; web typecheck clean; eslint clean on the new files (only the repo's zod no-redeclare warnings). Browser check at 412 px against a local API and database with seeded data. Home shows both chosen crests, prep chips, the last result, the invite alert and activity. Leagues shows the invite card, and Join league joins the private season and removes the card. The Club header shows the chosen crest.
- Leagues "next fixture" row: `/v1/me/calendar` items now carry `home_badge` and `away_badge` (one joined query, no per-row lookups), and the row draws the opponent's chosen crest. The web schema keeps them optional so calendars cached offline before this change still parse. Evidence: the test_schedule assertion; full suite 384 passed; ruff, mypy and the OpenAPI check clean; web typecheck clean.
- Not covered: local dev note: `expo start` fails when `apps/boundary/.env.staging.local` exists (Metro tries to parse it as JS); I verified from a copy without the env files, so that root cause isn't investigated yet.

## Update 2027-01-01 (market discovery: filters, sorting, watchlist, saved searches, notices, My bids groups)
- Fills market spec B gaps 4.2 to 4.8 and 4.14. Nothing here moves money or players.
- Migration 0031 (down_revision 0029, the last pushed one): `auction_watches` (club, auction; private), `saved_searches` (name 1 to 40, unique per club case-insensitive, criteria jsonb), `auctions.ending_notice_sent_at`. Caps under the club lock: 100 watches, 10 saved searches.
- `GET /v1/market/auctions` now lives in `app/api/market.py` and searches on the server: role, age, rating, potential and price ranges, 8 skill minimums, status (ending within an hour, watched, leading), seller (other managers or new talent), "fits my squad" (roles below the starter template, counting players the club is winning), and 7 sorts. Keyset paging for "ending", capped offset paging (500) for the others; unknown parameters and inverted ranges return 422.
- New: `PUT/DELETE /v1/market/auctions/{id}/watch`, `GET /v1/me/watchlist` (live first, finished kept 7 days), `GET/POST /v1/me/saved-searches`, `DELETE /v1/me/saved-searches/{id}`, `POST .../{id}/seen` (new-match count since last look). All writes use idempotency; guests are refused.
- `AuctionOut` gains `is_system`, `watched`, `my_state` (leading, outbid, awaiting_settlement, won, lost, cancelled, expired) and `listed_at`.
- Notices (outbox, once each): `bid.leading`, `bid.outbid` (now "went above your maximum"), `auction.extended` (to bidders and watchers), `auction.ending` (10 minutes before end, worker sweep, marked once with `for update skip locked`), `auction.ended` (bidders and watchers except the winner). Staging has no worker, so ending notices and watch pruning only run where the worker runs.
- Web: Market filter panel (draft, applied on "Show results"), status chips, sort menu, save this search, saved-search chips with new counts; auction cards show the portrait, seller ("New talent from BOUNDARY" or the club), a New talent chip and a watch star; Watchlist screen; My bids grouped into the 7 states; auction page watch button; Activity opens the auction from market notices.
- Not built (not in the schema): batting and bowling style filters.
- Evidence (executed): `tests/api/test_market_discovery.py` 9 passed; full backend suite against a real local PostgreSQL 16: 335 passed on the exact commit contents (373 passed on the shared working tree with other sessions' work). ruff, mypy, web `tsc` and eslint on the changed market files clean. OpenAPI regenerated (it had also drifted for `/v1/leagues/play-now` and `/staff/v1/overview`).
- Local database tests: pip package `pgserver` ships PostgreSQL 16 binaries; start with `pg_ctl -D <dir> -o "-p 55432 -k '' -c listen_addresses=127.0.0.1" start`, create `boundary_test`, then `BOUNDARY_TEST_DATABASE_URL=postgresql+psycopg://postgres@127.0.0.1:55432/boundary_test .venv/bin/pytest`. Never point it at staging (the fixture drops the schema).
- Risks: saved-search and watch counts run extra count queries per request (fine at current size; add indexes if the market grows). One earlier full run showed `test_release_rules` fail once and pass on re-run (order-dependent, not traced yet).
- Rollback: revert the commit and run `alembic downgrade 0029` (drops only the two new tables and the new column).

## Update 2027-01-01 (staff console: page, denials, rate limit, operator grants)
- Web page `/staff/operations` (screen 50, `apps/boundary/src/app/staff/operations.tsx`, `src/api/staff.ts`): counts, worker heartbeat, outbox, jobs by status, flags, Refresh. Not linked from the app, `noindex`, bypasses the offline read cache. A denied visitor gets the app's ordinary not-found page and a neutral tab title.
- API: denied attempts are written to `staff_audit` as `denied` in their own transaction and logged with the account id only; 30 reads per account per minute (PostgreSQL window, counted before the access check).
- Operator grants: `python -m app.domains.staff.admin grant|revoke <account-uuid> --reason "..."`. Needs an active account and a reason; the change and reason are audited in the same transaction. No app route can grant staff.
- Evidence (executed): test_staff_console 4 passed; ruff, mypy, eslint and web typecheck clean for these files; web export builds; browser check at 390 px against a local API (granted, refreshed, revoked, no overflow). Full backend suite 380 passed, 0 failed. CI green on 3821340.
- Not done: real Supabase MFA sign-in, staging, screen 49 (economy lab), remedies (own ADR), roles beyond `viewer` (founder decision).

## Update 2027-01-01 (signed-in Lighthouse: squad label in name, robots.txt)
- Squad rows: the accessible name is now the row's own text plus a hidden ", open profile" (WCAG 2.5.3 label in name). The old `aria-label` started with "Open profile:" and did not contain the visible text.
- `public/robots.txt` added (it was missing, so the SPA fallback returned HTML and Lighthouse marked it invalid). The staff page keeps its own `noindex` meta; robots.txt does not list `/staff/`, so the address is not advertised.
- Evidence (executed, local API + static build, Lighthouse mobile): Squad accessibility 100, best practices 100, SEO 100 (was 91 SEO and a label failure on 9 rows). e2e-api against the local API: 9 passed, 1 skipped, 1 failed. The failure is "market lists live auctions": the uncommitted Market.tsx copy now says "2 auctions live", so the test's `/live auctions/` needs updating with that change.
- Still open: Home desk and tutorial buttons (uncommitted home work) have 6 label-in-name failures; their aria-labels add punctuation and drop the visible "›". Performance on signed-in screens was not traced.
- Files: apps/boundary/src/screens/server/SquadList.tsx, apps/boundary/e2e-api/signed-in.spec.ts, apps/boundary/public/robots.txt, docs/status.md. Rollback: revert the commit.

## Update 2027-01-01 (flaky CI: random test club names refused by moderation)
- Cause: CI on 39f5125 failed `test_live_match::test_logs_are_immutable` with `KeyError: 'id'`. Test fixtures named clubs `Club <hex>`; moderation folds leetspeak, so a name like `Club 1cc98f964c` reads as the word "icc" (a blocked real brand) and is refused. About 1 in 5,000 hex names; with hundreds of clubs per run, CI failed at random. A clean re-run also hit `Testville 3221cc Hostsf`.
- Fix: all committed fixtures now use 12 random digits (`f"Club {uuid.uuid4().int % 10**12:012d}"`). Digits fold only to o, i, e, a, s, t, which spell no blocked term; `tests/test_moderation.py` pins both facts. docs/ENGINEERING_RULES.md backend rule 4 said "use `Club <hex>`" and now says digits, never hex.
- Also: e2e-api "market lists live auctions" now matches the committed Market copy ("N auctions live", from cd09ca9).
- Evidence (executed, clean worktree of HEAD plus this change, own test DB): backend 338 passed, 0 failed; e2e-api against a local API and static build, 10 passed, 1 skipped.
- Not changed (other sessions' files, still use hex): tests/api/test_market_discovery.py:21, tests/api/test_home_desk.py:129.
- Rollback: revert the commit.

## Update 2027-01-01 (market: per-watch reminders, withdrawn notice, squad-fit explanation)
- Closes the last market spec B gaps: MK-11 "configurable alerts", SO-06 "auction ending (opt-in)" and S52 "closing alert, stale/closed". Nothing here moves money or players.
- Migration 0034 (down_revision 0031, pushed): `auction_watches.ending_alert boolean not null default true`. Metadata-only in PostgreSQL 11+; existing watches keep the reminder they already had.
- `PUT /v1/market/auctions/{id}/watch` takes an optional body `{"ending_alert": bool}` (default true). Changing the switch on an existing watch does not count against the 100-watch cap or create a second watch. Answers `{auction_id, watched, ending_alert}`; `GET /v1/me/watchlist` items carry `ending_alert`.
- The `auction.ending` sweep skips a club that watches with the reminder off, even if it also bid. Bidders who never watched still get it.
- New notice `auction.withdrawn` ("Listing withdrawn") to watchers when the seller cancels. A listing with bids cannot be cancelled, so only watchers are involved; the seller gets nothing.
- `GET /v1/market/auctions` returns `needs` (the roles the squad is short of) when "fits my squad" is the filter or sort, otherwise null (`MarketPage` in OpenAPI).
- Web: Watchlist shows a reminder switch under each live watch (`role=switch`, 44 px, saved by the server before it flips). Market says which roles your squad is short of; with a full squad and no results it explains why and offers "Switch off Fits my squad". Closed cards say "Withdrawn by the seller", "No sale", "Sold" or "Settling", and show "reserve" or "top bid" instead of "final" when nothing sold. Market now loads the purse itself when opened straight from a link. Activity labels `auction.withdrawn`.
- Evidence (executed): 3 new tests written first and seen failing, then `test_market_discovery` 11 passed. Full backend suite on the exact commit contents against fresh local PostgreSQL 16: 340 passed (384 passed on the shared working tree with other sessions' work). ruff, mypy (80 files), web `tsc` clean; eslint on the market files shows only the 4 older `useFetched` errors in `shared.tsx`. OpenAPI regenerated and `--check` passes. Browser walkthrough (Playwright, 390x844, local API with 5 seeded clubs, no matches): status chips, youngest sort, fit explanation, filter and save a search, duplicate name refused with a clear message, watch star, reminder switch both ways, withdrawn listing in Watchlist, My bids groups (leading, outbid, won, lost), purse on a direct open, "Listing withdrawn" in Activity for the watcher and not the seller. No console errors.
- Also: `test_system_lots_are_identified_and_filterable` now picks the new system lot by set difference, not by newest `created_at`, so lots left open by other tests cannot confuse it (another session saw it fail once in a full run), and its test clubs are named with digits like the other fixtures (9743795 skipped this file because it had uncommitted edits).
- Not covered: the ending reminder needs the worker, and staging has none, so it only fires where the worker runs. The staging API serves the new routes only after a Render redeploy.
- Risks: none to money or ownership. The old `apps/mobile` client keeps its own schema; `needs` is an extra field it ignores.
- Rollback: revert the commit and run `alembic downgrade 0031` (drops only the new column). Another session's 0035 and 0036 chain after 0034, so downgrade those first if they are applied.

## Update 2027-01-01 (free hosting: worker inside the API)

Founder decision 2027-01-01: stay on free Render. Free Render has no background worker, so without one auctions never close and matches never start or play on staging.

- New flag `EMBEDDED_WORKER` (default false). When it is on, the API process starts the same worker loop (`app.workers.runner.run`) in a background thread on startup and stops it cleanly on shutdown.
- The separate worker (`python -m app.workers.runner`) is unchanged, and a failure still ends that process.
- In embedded mode, a failed pass is logged by error type only (messages can carry query parameters) and retried after 10 s, so the thread never dies silently. The heartbeat id is `embedded-<pid>`, so `/health/worker` shows whether it is alive.
- Keep-awake: when Render provides `RENDER_EXTERNAL_URL`, the API visits its own `/health/live` every 10 minutes so the free service does not sleep. A failed visit is ignored.
- `render.yaml` sets `EMBEDDED_WORKER=true` for staging. `docs/staging-runbook.md` is updated.
- Evidence:
  - `tests/api/test_embedded_worker.py` (4 tests): a real uvicorn process with the flag on settles a due auction by itself, beats as `embedded-*` and shuts down gracefully; flag off starts no thread; a failing sweep does not stop the loop and the loop stops when asked; keep-awake visits `/health/live` and ignores errors.
  - The existing `test_worker_process` still passes. Full backend suite on the exact commit contents, fresh local PostgreSQL: 344 passed; ruff, mypy and the OpenAPI check are clean.
- Not yet verified:
  - On Render itself: whether the self-visit actually keeps the free service awake. Check `/health/worker` after 30+ idle minutes once deployed.
  - Free Render includes 750 instance hours a month, so one always-awake service (about 744 h) fits only if no other free Render service runs.
- Risks:
  - The match engine and sweeps share one small free CPU with API requests, so responses are slower during match play.
  - The worker pauses during restarts and deploys (due work is picked up on the next pass).
  - Running a separate worker, or a second API instance, alongside it is unsupported.
- Rollback: set `EMBEDDED_WORKER=false` (or remove it) in Render and redeploy.

## Update 2027-01-01 (worker reliability, quality plan phase 1, PRI-162)
- Problem (from the audit): one exception in any worker sweep ended the worker process. After a restart the same row sorted first again, so settlements, fixtures, live matches, purges and jobs could all stop behind one bad row. A job that killed the worker (crash, out of memory) was reclaimed forever, because `_fail` never ran and so `MAX_TRIES` never applied.
- New `app/workers/sweep.py`: `item(kind, id, fn)` runs one row (already its own transaction), logs kind, id and the exception type only (never the message, which can carry bids or seeds), and backs that row off in this worker for 30 s doubling to 30 min. `run(name, fn, default)` does the same for a whole sweep. The backoff map only spaces out retries: it is bounded (10,000 keys), nothing is queued or locked in memory, and PostgreSQL stays the truth, so a restart simply retries each row once.
- Per-row isolation in `settle_due`, `expire_due`, `cancel_due`, `start_due`, `play_due`, `age_due` (age and retire), `live_due` and `purge_due`. `purge_due` now selects ids, then purges each account in its own transaction and re-checks `status='deleting'` and the due time under `for update skip locked`; the anonymising steps are unchanged.
- `runner.py`: the slow sweeps are one ordered list `SWEEPS`, each wrapped by `sweep.run`, inside the existing `run()` loop (separate and embedded worker alike). A failing sweep no longer ends the separate worker's pass; a database outage still does, and the platform restarts it as before.
- `queue.claim`: a running job whose lease expired after `MAX_TRIES` is marked `dead` with `last_error='lease_expired'` instead of being handed to the next worker.
- No migration. A durable quarantine table is deferred, because 0035/0036 from another session are not committed yet and a new number now would make two Alembic heads.
- Rule added: `docs/ENGINEERING_RULES.md` backend rule 8.
- Evidence (executed): 14 new tests (`tests/unit/test_sweep.py`, `tests/api/test_worker_isolation.py`) written first and seen failing (ImportError before `sweep.py` existed). After the change, the full backend suite on branch `fix/worker-reliability` against fresh local PostgreSQL 16: 356 passed after rebasing onto the embedded-worker commit (0afe6c0). `ruff check app tests` clean; `mypy app` strict clean (72 files). `test_embedded_worker` now also shortens `IDLE_PAUSE`, because a failing sweep no longer fails the pass.
- Not covered: no real worker process was run against staging (staging has no worker). The outbox Realtime consumer is still missing; the in-app inbox reads the outbox directly, so inbox notices are unaffected.
- Risks: a row that always fails is now retried every 30 min per worker and logged instead of stopping everything; watch the `sweep item failed` log line. An auction, fixture or account could sit unprocessed longer than before if its failure is permanent, so that log needs an alert once monitoring exists (phase 7).
- Rollback: revert the commit. No schema or data change.

## Update 2027-01-01 (player history, fair-value range, wallet transactions, friends head to head)
- Player transfer history (MK-07): `GET /v1/players/{id}/history` (`app/domains/market/history.py`) lists up to 50 events (founding squad, auction, trade, scout signing, academy cover, release, retirement) with the club name and, for auctions only, the sold price. It never exposes private maximums, trade terms or the player's retirement age. Unknown player gives 404.
- Fair value (MK-06): `GET /v1/market/typical-price` now returns the median plus the 25th-75th percentile range, the sample size, the window in days, and a confidence level (`none` below 3 sales, `low` below 10, `normal` at 10 or more; at most the last 20 sales in 30 days).
- Wallet transactions (CL-02): `GET /v1/wallet/transactions?currency=all|purse|coins&limit=1..50&cursor=` gives the club's own ledger transactions, newest first, grouped per journal transaction into available and reserved changes. Labels come from the reason; an id reference is returned only for auction and trade rows; metadata is never returned. Paging is keyset; a malformed cursor gives 422. It only reads and never edits balances.
- Friends: `compare` adds `head_to_head` (played, wins each side, ties and no-results, last 5 with result text) counted from finished fixtures between the two clubs. Sending a friend request notifies the target (`friend.requested`) and accepting notifies the requester (`friend.accepted`) through the outbox and inbox. This stays behind the existing `friends` flag.
- Web: the auction page shows Fair value (range, sample size, confidence) and Transfer history. The closed auction, Sell and player profile screens show the history or guide. Wallet has a Transactions list with All, Purse and Coins filters and "Show older". Auction rows open the auction. Friend compare shows a head-to-head record and W/L/T chips.
- Evidence (executed):
  - New tests: `test_player_history_shows_clubs_and_auction_price_only`, `test_wallet_transactions_are_own_club_paged_and_labelled`, `test_friend_request_and_accept_reach_the_inbox`, `test_head_to_head_counts_finished_meetings_from_each_side`; updated the typical-price asserts.
  - Full backend suite 388 passed, 0 failed (shared working tree). mypy (82 files), ruff and OpenAPI `--check` are clean, as are web typecheck and eslint on the touched files.
  - Browser check at 412 px (headless Playwright, local API and database): the Wallet transactions list and the Coins filter; the auction page with Fair value ("Not enough sales yet (0 of 3)") and Transfer history ("Founding squad, Pune Peshwas"); the Leagues next fixture with the opponent crest. No page errors. The 404s in the console are flag-off features (daily, grants, scout, shop).
- Not covered: the friends head-to-head card was not browser-checked (friends flag off in the local database); it is tested only through the API.
- Risks: history prices are matched to the sold auction by time (within 1 second of the ownership change). A manual ownership change without an auction would show no price, which is safe.
- Changed files: backend/app/domains/market/history.py (new), backend/app/domains/wallet/history.py (new), backend/app/domains/market/auctions.py, backend/app/domains/friends/service.py, backend/app/domains/clubs/inbox.py (two text lines), backend/app/contracts/v1.py, backend/app/api/v1.py, backend/tests/api/test_settlement.py, backend/tests/api/test_friends.py, packages/contracts/openapi.json, apps/boundary/src/api/client.ts, apps/boundary/src/api/friends.ts, apps/boundary/src/screens/server/market/PlayerHistory.tsx (new), Bid.tsx, Sell.tsx, profile/Profile.tsx, WalletHistory.tsx (new), Wallet.tsx, FriendsCard.tsx.
- Rollback: revert these files. There are no migrations.

## Update 2027-01-01 (public club profile and club history: CL-03, CL-04, CL-05)
- `GET /v1/clubs/{id}/public` (`app/domains/clubs/public.py`) shows any club as other managers see it:
  - name, city, founding date, crest and kit, reputation tier
  - record (played, won, tied, titles, runner-ups, win % rounded, or null before the first match)
  - trophy cabinet (champion or runner-up, with league and season number)
  - earned achievements, the last 5 finished results with opponent and margin, the 5 best-rated players (name, role, age, rating)
  - head to head with my club (null on my own profile)
- It never returns balances, transactions, account ids, email, potential or retirement age; a test scans the JSON for these words. Platform clubs, clubs of suspended or deleted accounts, and unknown ids give 404. It only reads. Guests can view it.
- Web: screen 39 is now server-driven. `s39` is my club ("Club history, what other managers see") and `s39?c=<id>` is any club. The Club tab has a "Club history and trophies" link; recent-form rows open the opponent's profile; league table club names open the profile (the accessible name contains the visible name).
- Evidence (executed):
  - `tests/api/test_club_public.py` 3 passed: private-data scan; 404 cases; a real 4-club season fast-forwarded to a champion checks record arithmetic, win %, form order and the champion's trophy.
  - Full backend suite 395 passed, 0 failed (shared working tree). ruff, mypy (83 files) and OpenAPI `--check` are clean; web typecheck is clean and eslint on the new files is clean.
  - Browser check at 412 px (local API and database, headless Playwright): own history, a rival's profile with head to head ("You 1, Chennai Tide 0"), form row to opponent, and league table to profile. No page errors.
- Changed files: backend/app/domains/clubs/public.py (new), backend/tests/api/test_club_public.py (new), backend/app/contracts/v1.py, backend/app/api/v1.py, packages/contracts/openapi.json, apps/boundary/src/api/clubs.ts (new), apps/boundary/src/screens/server/ClubHistory.tsx (new), apps/boundary/src/screens/server/profile/index.ts, apps/boundary/src/screens/server/squad/Club.tsx, apps/boundary/src/screens/server/league/League.tsx (table name cell only).
- Risks: each profile view runs about 14 small queries (the achievements list reuses the profile's per-achievement queries); fine at current scale, cache or combine them if profiles become hot.
- Rollback: revert these files. There are no migrations.

## 2027-01-01, Home desk: result and activity links, watched auction alert (spec 3.1, 3.2, 3.4)

- Built:
  - The Home "Result" button opens the match that was just played. It used to open the live or next fixture because it passed no fixture. "Open live match" now passes its fixture too.
  - Recent activity rows open where they point: a match opens its result, a league opens its season hub, and a trophy opens the season result. A player acquired or trained opens that player's profile, but only while the player is still yours. A sale or released bid opens its auction. A player traded away opens nothing.
  - New Needs-Attention item "Watched auction ending soon" (priority 2). It shows for auctions you watch with the ending alert on that close within an hour, that you did not list and are not leading. Leading an auction keeps its own alert. One auction opens its bid page; several open the watchlist.
  - Contract: `DeskNextMatch.season_id`, `DeskLastResult.season_id`, and `DeskActivity.route` and `player_id` (both nullable). These are additive response fields.
- Evidence (executed):
  - tests/api/test_home_desk.py: 10 passed. The new and extended assertions were seen failing first (4 failed), then passing.
  - Full backend suite 403 passed, 0 failed (shared working tree). ruff, mypy (83 files) and OpenAPI `--check` are clean. Web typecheck is clean; eslint has 1 existing-style warning (zod `no-redeclare`).
  - Browser check at 412 px (local API and database, headless Playwright): Result went to `s37?f=<last fixture>&s=<season>` showing "Victory, Chennai Tide". Activity rows opened the match result, the player profile (Neel Roy) and the season hub (Lantern Cup). The watched alert opened the auction bid page with 38 minutes left. No page errors.
- Not browser-checked: the trophy, sold and refund rows (no such local data). Their routes are covered by the API tests (trophy) and by code review (sold and refund).
- Local-only note: the local dev database was stamped with a revision number from before renumbering. It got 0034's column (`auction_watches.ending_alert`) and was re-stamped to 0036. Staging and production are untouched.
- Changed files: backend/app/domains/home/desk.py, backend/app/contracts/v1.py, backend/tests/api/test_home_desk.py, packages/contracts/openapi.json, apps/boundary/src/api/desk.ts, apps/boundary/src/screens/server/home/Desk.tsx.
- Risks: retirement alert is still estimated from public age and rating (the real retire_age stays private). The stadium background is still an original SVG pending an art decision.
- Rollback: revert these files. There are no migrations.

## 2027-01-01: Money simulation for the launch money features (report only; every flag stays off)
- What: the offline economy simulator now models rewarded video (ads-v1), host clubs' welcome money and the "hosted season pays no reward" rule, grant-v1, daily-v1, the Coin shop, scout-v1 and the receive cap. It uses the real policy constants from `backend/app`. New `--launch` mode runs 18 scenarios with 5 seeds each. Results and founder decisions: `docs/economy-sim-report.md`, section "Launch policies (2027-01-01)".
- Headline:
  - grant-v1 alone passes every gate.
  - ads-v1 purse videos at 20 per 28 days are too generous; the candidate is 8, and only with the grant.
  - Hosted seasons paying nothing breaks affordability unless the grant is on.
  - Host welcome money is inert.
  - The Coin shop is bought out by daily and Coin videos.
  - scout-v1 is an unmatched sink.
- No policy value, flag, migration or app code changed.
- Changed files:
  - `backend/dev/economy_sim.py`
  - `backend/tests/unit/test_economy_sim.py`
  - `docs/economy-sim-report.md`
  - `docs/status.md`
- Evidence (executed):
  - `pytest tests/unit/test_economy_sim.py`: 15 passed in the worktree; 14 passed + 1 skipped in a clean copy of the commit (the scouting check skips until that module is committed).
  - `ruff check`: clean.
  - The full `--launch` run exited 0, with conservation PASS in all 18 scenarios × 5 seeds.
  - The flags-off baseline is identical to the previous full report.
- Risks:
  - Synthetic engagement and hosted-share assumptions.
  - Prices do not react to money held, so inflation is under-stated.
  - Not a forecast and not a certification.
- Rollback: revert this commit. It only touches the dev tool, its tests and docs.
- Gate: founder to choose the decisions listed in the report. Each chosen number becomes a new versioned policy and is re-simulated before its flag is turned on.

## Update 2027-01-01 (scalability, quality plan phase 6, PRI-167)
Depends on phase 1 (`fix/worker-reliability`, PR #2); this branch is stacked on it.

- Account lookup (`app/security.py`, new `resolve_account`): every authenticated request used to run `insert ... on conflict do update set auth_subject = auth_subject`, which rewrote the account row (a new row version and WAL) on every request. It is now one statement, `insert ... on conflict do nothing` plus a read of the existing row, so a known account is never written. Concurrent first sight is safe: the unique index makes exactly one insert win, and the rare request whose snapshot began before that commit gets no row and runs the statement again. The brief asked for "write when `last_seen` is older than 10 minutes", but `accounts` has no last-seen column and no migration number is free (0035/0036 are held by another session), so activity tracking is deferred; when a migration is possible the statement becomes `on conflict do update set last_seen = now() where accounts.last_seen < now() - interval '10 minutes'`.
- Rate limits (`app/core/ratelimit.py`): writes and the anti-abuse caps (name check, club create, search, play-now, invite join, export, staff, ads callback) still use the PostgreSQL counter, unchanged and globally enforced. The general club-scoped read bucket (`api:<account>`, 600 per minute, used only by GET routes via `_with_club`; checked by script that all 23 callers are GETs) now uses `LocalLimiter`: an in-process, per-instance fixed window, bounded to 50,000 buckets (LRU). It is documented as best effort and non-authoritative: it resets on restart, N instances allow up to N times the cap, an evicted bucket starts again. Nothing competitive depends on it.
- Live match snapshots (`app/domains/match/snapshots.py`, `live.py`): a poll used to replay the match from ball one. `live.rebuild` now resumes from the newest over-boundary snapshot whose inputs match exactly, and `advance` stores the new boundary after each over. Engine code is unchanged; a snapshot is a pickled copy of the engine's own state dict. The key is (match id, engine version, overs, sha256 chained over seed, playoff flag, toss choice and every earlier over's accepted command), so any different input is a different key and a stale entry can never be used. Storage is a bounded per-process LRU (1,024 entries, 32 MiB; a snapshot is about 23 KB); a miss is a full replay, which is always correct. Snapshots and keys are never returned, logged or persisted, and the key holds a one-way digest, never the seed. A durable snapshot table is deferred (needs a migration).
- Load test (`backend/dev/loadtest.py`, local only, no paid service): runs migrations on a throwaway local database, seeds 200 clubs through a real uvicorn on 127.0.0.1 over HTTP (httpx, 16 threads), lists 100 auctions, then measures 1,000 requests per read endpoint and 4 rounds of 100 bids. Writes per request are INSERT/UPDATE/DELETE statements with rowcount > 0 counted on the API's engine; WAL bytes per request come from `pg_current_wal_lsn()` before and after each phase.
- Measured (executed, same laptop, local PostgreSQL 16.2, default engine pool). Before = base commit cbd62da, after = this branch, run back to back with the same script:

  | phase | p95 ms before | p95 ms after | writes/req before | writes/req after | WAL B/req before | WAL B/req after |
  |---|---|---|---|---|---|---|
  | GET /v1/me | 61.5 | 76.3 | 1.0 | 0.0 | 196 | 0 |
  | GET /v1/me/bids | 72.5 | 67.6 | 2.0 | 0.0 | 415 | 0 |
  | GET /v1/inbox | 86.0 | 85.0 | 2.0 | 0.0 | 373 | 0 |
  | GET /v1/me/calendar | 73.6 | 80.4 | 2.0 | 0.0 | 374 | 0 |
  | GET /v1/market/auctions | 100.0 | 137.4 | 2.0 | 0.0 | 374 | 1468 |
  | GET /v1/club/roster | 105.9 | 122.1 | 1.0 | 0.0 | 200 | 4 |
  | GET /v1/market/auctions/{id} | 122.3 | 114.5 | 2.0 | 0.0 | 373 | 0 |
  | POST bid (rounds 1 to 4) | 300.7 / 601.0 / 364.7 / 450.7 | 245.5 / 373.4 / 331.0 / 349.5 | 12 / 16 / 16 / 16 | 11 / 15 / 15 / 15 | about 7,400 to 8,600 | about 5,900 to 15,000 |

  Live state rebuild at over 34 (v3, in process, median of 20): full replay 7.46 ms before, 7.56 ms cold after, 0.17 ms resuming from the previous over's snapshot (about 23 KB per snapshot).
- What the numbers say: reads no longer write anything (writes per request 0, WAL 0 on most read phases), and every bid does one write less. Latency on one laptop with no contention did not move beyond noise: an earlier identical pair of runs had the auction search p95 at 185.7 ms before and 95.4 ms after, the opposite of the table. Read latency here is dominated by request handling and RS256 verification, not by the removed writes. The WAL on the search phase after the change is not from our statements (writes counted 0); it is most likely PostgreSQL hint-bit or page-prune records. The benefit is fewer row versions, less vacuum and WAL, and no lock on the account row under many concurrent clients; this run cannot show how that plays out under real contention.
- Tests written first and seen failing (collection ImportError before `resolve_account`, `LocalLimiter`, `snapshots` existed): `tests/api/test_scalability.py` (6: account row xmin unchanged over repeat requests, 8 concurrent first sights give one account, suspension seen without a write, reads write no `api:` rate-limit row while a write still counts `write:` in PostgreSQL, the read limit still returns 429 with retry-after, the local limiter windows and stays bounded), `tests/golden/test_live_snapshots.py` (20: snapshot resume equals full replay at every over for v3, v4, v5 and v6 with toss bat, field and none and legal, illegal and absent commands; resume from a distant snapshot and mutation safety per engine; a different command history, seed, toss, version or playoff flag never reuses a key; keys never contain the seed; the cache is bounded by entries and bytes), and `test_live_view_from_snapshots_equals_a_cold_full_replay` in `tests/api/test_live_match.py` (12 overs of a real live match through the API: the warm poll hits a snapshot and equals a cold-cache poll; the view has no seed, snapshot or RNG field).
- Evidence (executed after the last edit): `ruff check app tests dev` clean; `mypy app` strict: no issues in 73 source files; full backend suite against local PostgreSQL 16, run four times on the final code: 383 passed three times; one run had 1 failed, 382 passed, and the failing test was not captured (that run did not print names, and `-p no:cacheprovider` disables `--lf`). Two further runs with `-rf` to catch it both passed 383. Treat it as an unidentified intermittent failure until CI shows otherwise. The match origin, seed and engine version are trigger-protected (`match_attempts_guard`), so the snapshot key does not need to cover them.
- Not covered: no multi-instance run (the per-instance read limit and per-process cache were only exercised in one process); no staging or Render measurement; no HTTP-level live-poll load test (the live rebuild was timed in process); no long soak. Nothing here is a capacity claim.
- Risks: with several API instances a client can make up to N times 600 reads per minute (acceptable for reads, writes stay global). The snapshot cache costs up to 32 MiB per process; on the free Render instance (512 MB, API plus embedded worker) that is a noticeable share, lower `CACHE` if memory is tight. A bug in the key would be caught by the replay-equality tests only for the inputs they cover; the key deliberately includes every input that `replay` reads.
- Rollback: revert the commit. No schema, data or flag change; the old code path (full replay, DB read counter, row upsert) comes back as is.

## Update 2027-01-01 (safe defaults and security, quality plan phase 2, PRI-163)

- **Fail closed on environment.** `Settings.environment` now defaults to `production` (was `local`). Anything other than local/test already refused to start without `JWKS_URL` and `JWT_ISSUER` (`app.main.create_app`); now a missing `ENVIRONMENT` does too. Made explicit everywhere that relied on the old default: `tests/conftest.py` (sets `ENVIRONMENT=local` before the app is imported), the CI `backend` job, README dev command, `dev.server` and `dev.e2e_seed` usage lines, staging runbook. Already explicit and unchanged: `infra/compose.yaml` and `infra/.env.example` (local), `render.yaml` and `backend/.env.example` (staging), CI `e2e-api` (test). The Docker image sets nothing, so a container started without `ENVIRONMENT` is production.
- **Ad callback.** The HMAC signature is verified (pure, no database) before the shared `ads_callback` rate limit, so forged callbacks no longer use up the limit that real ones need. The `ads_rewarded` flag stays off.
- **Trade privacy.** accept, decline, cancel and counter check that the caller is one of the two clubs before any lock is taken; a non-party gets the same 404 `NOT_FOUND` ("Offer not found.") as a missing offer and never queues on the offer's locks. A party in the wrong role still gets 403.
- **Ledger.** When a `business_key` already exists, `post()` compares the stored entries (currency and the multiset of account and delta) and raises `LedgerKeyConflict` (transaction rolls back) on a mismatch instead of returning silent success. Insufficient funds is detected by the constraint name (`ledger_accounts_check3`, the `balance >= 0` check, pinned by a test) from psycopg's diag, not message text. The old text match also turned the "balance may only change through journal entries" trigger error into INSUFFICIENT_FUNDS; it no longer does.
  - The new check found a test that hid a real gap: the daily reward streak tests moved the stored last claim back a day and claimed again on the same real day, so the second "claim" reused the day's ledger key and silently paid nothing. The tests now move the server's day instead and assert the coins actually arrive. Production is unaffected (one claim per club per day is enforced under lock).
- **Idempotent rejections.** A deterministic `ApiError` from a handler (4xx, not 429, not retryable) is now stored in `request_receipts` with its status and `{"rejection": {code, message, details, retryable}}`; a retry with the same key and body gets the same error without running again. The handler runs inside a savepoint, so its effects roll back and only the receipt commits. No migration needed (existing `http_status` and `response` columns). Retryable errors (503, 429, "please wait") are not stored. The web client makes a new key per request, so this does not change what users see.
- **Dev token.** `accessToken()` returns `EXPO_PUBLIC_DEV_TOKEN` only when `__DEV__` or `EXPO_PUBLIC_E2E === "1"`. The CI `e2e-api` build sets `EXPO_PUBLIC_E2E=1`. New `apps/boundary/scripts/check-dist-secrets.mjs` fails when a JWT-shaped string is in `dist/` (Supabase's legacy public anon key, payload role `anon`, is allowed; it never prints the token). It runs in the manual `deploy-web-staging` workflow after the export and before the upload. Nothing was deployed.
- Evidence (executed in this session, worktree on `fix/safe-defaults`, fresh local PostgreSQL `bt_p2`):
  - Tests written first: 9 new tests failed before the fix (9 failed, 12 passed in the targeted run): default is production, missing ENVIRONMENT without JWKS refuses to start (subprocess import of `app.main`), 600 unsigned callbacks then a signed one is granted, outsider gets a uniform 404 on accept/decline/cancel/counter, outsider is refused while a party holds the offer lock, reused ledger key with different amounts fails, the constraint name is pinned, a rejected handler is rolled back and its rejection replayed, the API stores and replays a 403 rejection. After the fix: targeted files 46 passed.
  - Full backend suite: 356 passed (first full run: 355 passed, 1 failed, the daily streak test above, fixed in the test). `ruff check app tests` clean; `mypy app` (strict) no issues in 71 files; web `tsc --noEmit` clean.
  - Dist scan, manual runs: planted fake token in a temp dir exit 1, clean dir exit 0, anon-role token exit 0. Real `npm run build:web` with a fake `EXPO_PUBLIC_DEV_TOKEN` and no E2E flag: "ok, 14 files scanned, no tokens" (the guarded branch is removed from the bundle). Same build with `EXPO_PUBLIC_E2E=1`: FAIL, exit 1, one token in `_expo/static/js/web/__common-*.js`.
- Not covered: the CI workflows themselves were not run here (they run on push); the staging deploy workflow with the new scan step was not dispatched. Playwright `e2e:api` was not run locally. No load test of the callback path.
- Risks:
  - Any deployment that relied on the old `local` default without setting `ENVIRONMENT` now refuses to start unless `JWKS_URL` and `JWT_ISSUER` are set. Staging (`render.yaml`) sets `staging` and needs those values anyway.
  - A client that reuses one Idempotency-Key for a corrected retry after a 4xx now gets the stored rejection (or IDEMPOTENCY_KEY_REUSED if the body changed). The Boundary web client uses a fresh key per request; the old `apps/mobile` client was not checked.
  - A future change that reposts an existing ledger key with different amounts now fails loudly (500) instead of silently; that is the intent, but it surfaces as an error to the user for that request.
  - Unsigned callbacks are no longer rate limited at all; each costs one HMAC and no database work.
- Rollback: revert the commit. No migration and no flag changes. Stored rejection receipts are ordinary `request_receipts` rows and are harmless after a revert.

## Update 2027-01-01 (web correctness and lint in CI, quality plan phase 3, PRI-164)

Web client only (`apps/boundary`) plus CI. No backend, schema or economy change.

- Lint in CI: the web job now runs `npm run lint` and `npm run test:unit` after typecheck. ESLint errors went from 62 to 0 (warnings 43 to 44: two new `no-redeclare` warnings from the Zod schema plus type pattern used across `client.ts`, one unused import warning removed). No `eslint-disable` was added; three old `exhaustive-deps` disables were removed.
  - 29 components defined during render (which remount and drop keyboard focus) are now module-level components.
  - 14 setState-in-effect: editable drafts (lineup, order, captaincy, match plan, desktop squad) copy a new saved server copy during render; first loads set state only after the request settles; the fetch hooks reset on new deps during render (`src/hooks.ts`: `useDepsKey`, `useLatest`); the name check derives "checking" instead of setting it; the live over list appends during render.
  - 6 refs and 4 purity: no ref reads or `Date.now()` during render (lazy state initialisers, timers, a ref written after render).
  - 8 unescaped apostrophes and 2 `no-undef` in the build script.
- Root `ErrorBoundary` (`src/app/_layout.tsx`, `src/ui/CrashScreen.tsx`): a plain "Something went wrong" card with Try again (re-renders the route) and Reload. Neutral and cobalt, role=alert, focus moves to the heading, no error text shown.
- Offline cache (`src/api/offline.ts`): the allow-list now matches the real read paths (it missed `/me/calendar`, standings and scorecards); a cached read is also served on 502/503/504, not only on a network error; saved copies are keyed by account (learned from `GET /me`), a different account drops the previous copy, and sign-out clears all of it.
- Idempotency keys (`src/api/intent.ts`): one key per user intent instead of per request. A retry reuses the key only when the previous attempt had no definite answer (network error, 5xx, 429). After a success, any other 4xx (the server stores that rejection as the receipt, PR #3), a changed body, or sign-out, the next attempt gets a new key.
- Sign-out (`signOutAndForget` in `src/api/server.ts`): clears the server store, the offline copy, pending intents and the persisted `user`/`onboarded`, so the next boot does not call the API signed out.
- Zod: saved-search `criteria` and live `my_command` are parsed (unknown keys dropped, malformed fields ignored) instead of cast.
- Axe: `@axe-core/playwright` 4.14.1 (exact) scans Home, Squad, Market, League and Wallet in the signed-in e2e job and fails on serious or critical WCAG 2.1 A/AA findings. It found three `label-content-name-mismatch` issues, now fixed (getting-started rows, wallet button, "Leave this league").
- Evidence (executed in a separate worktree):
  - Unit (new, Playwright runner, no browser): written first, 18 failed before the change; now `npm run test:unit` 28 passed (offline 5, client 16, DTO 7).
  - `npm run typecheck` clean; `npm run lint` 0 errors, 44 warnings.
  - `npm run build:web` then `npm run e2e` (mocked): 9 passed.
  - `npm run e2e:api` against a local API (`dev.server`, ENVIRONMENT=local, own throwaway database, fresh `dev.e2e_seed --live`): 16 passed, including the 5 axe scans with no moderate or minor findings printed. A first run failed 4 flows only because it reused a seed the earlier run had already used up (bid placed, player bought, league joined); a fresh seed passed all 16.
  - ErrorBoundary: checked once with a temporary throwing build (not committed): heading, alert role, both buttons and focus on the heading confirmed in Playwright, screenshot reviewed.
- Not covered: no automated test for the ErrorBoundary (it needs a screen that throws); native Android not run; axe covers five screens only, in one viewport (390x844), with seeded data; CI itself not yet seen green on this branch.
- Risks: the render-time state resets change when drafts reset (same trigger, one render earlier); an unsaved draft is still replaced when a new server copy arrives, as before. Offline copies saved before this change under the old keys are ignored and cleared on the next sign-out or account change. Other sessions have uncommitted edits to some of the same files (`auth.tsx`, `squad/Club.tsx`, `squad/Home.tsx`, `league/League.tsx`, `profile/Profile.tsx` area) in the main tree, so merges may conflict.
- Rollback: revert the branch's commits; no data or migration to undo. The offline cache keys are versioned (`boundary.offline.v1:`), so reverting leaves only unused local keys.

## Update 2027-01-01 (design-system compliance, quality plan phase 5, PRI-166)

Branch `design/ds-compliance`, stacked on `fix/web-correctness` (PR #4). Web client only (`apps/boundary`); no backend, API, migration or data change.

What changed
- Error token. New kit tokens `--err` (#8FB0FF, cobalt text) and `--err-bg`, an `alert` icon, `ErrText` (icon plus words, `role="alert"`) in `ui/kit.tsx`, and `FieldNote` / `problemBorder` in `ui/field.tsx`. Errors are now a cobalt outline plus an icon and words, never coral. Inline coral error text, error borders, error cards (`State` err tone, `Notice`, `msg` cards, delete confirmations, refused-order alert) all moved to the error token.
- Coral only on live state. Coral stays on: the `.chip.live` badge, the brand logo ball, the cricket-ball illustrations, the ball in play on the live field view, the final-minute auction countdown, "closes within a minute" on auction rows, and the last 5 seconds of the live match decision countdown. The wicket "W" marker moved off coral (ink fill, paper text): a wicket is an event, not live state. Outbid chips moved to ink on paper. The "Confirm reset" button lost its coral style.
- Amber only for Coins and seams. Lineup empty slots and selection, batting-order "moved" markers, captain slot, Home "VS" and lock card, Lobby blocking alert, Squad tick badges, Landing step numbers, stump bails on the live pitch, prototype warnings, gates, timers and chart guides moved to cobalt (`--pitch`, `--pitch-t`, `--pitch-x`) or to text weight. Amber remains on Coins (Wallet, Earn, Club, Home, Coins chip, reward burst) and dashed seams (`--seam`, `--seam-soft`). `.chip.warn` is cobalt and bold.
- Radius. `.raise` and `.btn` 8px to 6px; panel, tile, segmented-control and button radii of 7, 8, 9, 10 and 12 to 6 (circles and pills kept).
- Raw hex in screens. New tokens `--hero`, `--hero-hi`, `--hero-mid`, `--hero-lo`, `--hero-t`, `--pitch-m`, `--hi`, `--hi-soft`, `--scrim`, `--scrim-soft`, `--seam`, `--seam-soft`, `--on-bail`, `--panel2`. Every raw colour under `src/screens` now uses a kit token; `src/screens` has 0 raw hex or rgba values left.
- One glow per screen. On the live match screen the toss card only glows while the viewer is making the toss call; otherwise the over decision is the single glowing item.
- Colour guard. `scripts/ds-colors.js` (`npm run check:colors`, added to the CI web job after lint) fails on raw coral or amber hex, rgb() or rgba() outside the allow-listed files, on `var(--ball)` / `var(--ball-t)` outside the listed live-state files, and on any green hex, rgb or named colour. Each allow-list entry carries its reason in the script.

Counts (from `git diff -U0` on `apps/boundary/src`)
- Coral uses removed: 75 occurrences on changed lines, 1 added (the live decision countdown moved from amber to coral text), net 74.
- Amber uses removed: 90 occurrences on changed lines, 6 re-added on rewritten Coins or seam lines, net 84.
- Radii changed: 36 (including `.raise` and `.btn`).
- Raw hex and rgba in `src/screens`: 84 removed, 0 remaining.

Evidence (executed in the worktree after the last edit)
- `npm run typecheck`: clean.
- `npm run lint`: 0 errors, 44 warnings (unchanged from the phase 3 baseline).
- `npm run check:colors`: passed, 139 files. A planted file with coral hex, amber rgba, `var(--ball)`, a green hex and a named green failed with 6 findings and exit code 1 (file removed afterwards).
- `npm run test:unit`: 28 passed.
- `npm run build:web`: succeeded (plain build for the mocked e2e, API build for e2e:api).
- `npm run e2e` (mocked): 9 passed.
- `npm run e2e:api` against a local API and a fresh local seed: 16 passed, including the 5 axe scans of Home, Squad, Market, League and Wallet.
- Before and after screenshots at 390x844 (Home, Squad, Market, League, Wallet, bid, lineup, batting order, two live match states, Club, plan, a market load error and a sign-in email error) were taken locally and reviewed; they are not committed.

Not covered
- Label-in-name on the Home desk and `TutorialCard`: those files are not on this branch (they exist only as uncommitted work in the main tree), so they were not changed here.
- Raw hex inside `src/ui` prototype and illustration files (`art.tsx`, `art3d.tsx`, `game.tsx` portrait and card tones, `Group*.tsx` hero gradients), `app/_layout.tsx` boot CSS and `app/staff/operations.tsx` (its own token map) were not tokenized; the colour guard still covers them for coral, amber and green.
- The bid screen's stepper row overflows horizontally at 390px (the minus button is clipped and the input runs past the right edge). It is the same in the before shot, so it is a pre-existing layout bug, not fixed here.
- No native Android check; web only.

Risks
- Borderline live-state calls needing founder confirmation: the final-minute auction countdown and "closes within a minute" rows stay coral as live; the last 5 seconds of the live match decision countdown is now coral text (it was amber); the brand logo and cricket-ball illustrations keep coral leather; the Coins/trophy metal gradients in `art3d.tsx` keep amber hex.
- `--err` is the same colour as `--pitch-t`, so errors are told apart by the icon, words and outline, not by hue alone.
- Rollback: revert the branch's commits. No data, migration or API contract to undo; the CI step goes with the revert.

## Update 2027-01-01 (launch groundwork, quality plan phase 7, PRI-168)
- What: groundwork for launch readiness. Local only; nothing deployed, no flag, migration, policy or app code changed.
- Backup and restore drill, `backend/dev/backup_drill.py`:
  - Dumps the source with `pg_dump` in custom format (schema `public`) inside a read-only REPEATABLE READ snapshot. It counts rows in that same snapshot, so counts stay exact even on a live source.
  - Restores into a new scratch database, then checks that `alembic current` equals the repository head and the source revision.
  - Compares row counts for every table and checks 7 ledger invariants: each transaction sums to 0; at least 2 entries per transaction; no cross-currency entry; balance equals the sum of entries; no negative club balance; each currency sums to 0; purse escrow equals active reservations plus open trade-offer holds, and coins escrow is 0.
  - Prints PASS or FAIL per step, then drops the scratch database.
  - Refuses a target name without the prefix `drill_`/`bt_`, a name that is not a plain identifier, the source's own name, a non-local target server, or an existing database. It drops only what it created.
  - Passwords go through `PGPASSWORD`, never argv, and are masked in the output.
- Tools: `pg_dump`/`pg_restore` are not on PATH and not in the backend venv. The `pgserver` pip package ships PostgreSQL 16.2 client tools in `pginstall/bin`; the drill finds them via `--pg-bin`, `BOUNDARY_PG_BIN`, PATH or that package.
- Bug found by the drill and fixed before commit: a `--schema=public` dump runs `CREATE SCHEMA public`, which failed on a fresh database. The drill now drops the empty default schema in its own new database first.
- Drill output (executed locally, PostgreSQL 16.2):
  - Source `bt_p7src` was migrated to 0034 and seeded with `dev.e2e_seed --live` through a local `dev.server`, plus one escrowed bid. It held 5 clubs, 11 journal transactions, 22 entries, 1 active reservation, 1 open trade offer, 2 auctions and 6 fixtures.
  - Target `bt_p7dst`: dump 161,619 bytes in 0.1 s, restore 0.3 s; alembic restored 0034 = source 0034 = repo head 0034; 52 tables, 429 rows, 0 differences; 7 ledger invariants hold; scratch database dropped. RESULT: PASS, exit 0.
  - A run with a dummy password in the source URL printed `postgres:***@` and the password 0 times.
  - Target `bt_p7src` (the source) and `boundary` were both refused.
- Tests: `tests/unit/test_backup_drill.py` (19, guards, redaction, argv, count diff, exit code 2), written first and seen failing at collection. `tests/api/test_backup_drill.py` (2) runs the real drill on the test database after real money flows (an escrowed bid and a settled sale), checks the scratch database is gone, and checks that an existing database is refused and left alone. It skips with the reason when the tools are missing or older than the server.
- Release gate: `docs/RELEASE_GATES.md` has a new "E status (2027-01-01)" table: each go/no-go item is done, partial or blocked on founder, with evidence from PRs #2 to #5 (all still open) and sections of this file. It also lists 8 open founder decisions, none of which are decided here.
- Runbook: `docs/staging-runbook.md` has a "Backup and restore drill" section covering local use and the staging procedure. For staging: a read-only dump or a Supabase backup, always restored into a local scratch database, never over staging.
- Evidence (executed after the last code edit):
  - `ruff check app tests dev`: all checks passed.
  - `mypy app`: no issues in 71 source files.
  - The drill tests plus `test_migration_chain`: 23 passed.
  - Without the tools: 2 skipped, with the reason printed.
  - The full backend suite was not run, because no app code changed.
- Not covered:
  - No run against staging or a Supabase backup; the founder does that per the runbook.
  - RPO/RTO not measured.
  - Only schema `public` is dumped.
  - CI uses a `postgres:17` service. If the runner's `pg_dump` is older than 17, the DB drill test skips there (it does not fail), so CI may not exercise it.
  - Player ownership and roster invariants are not part of the drill checks.
  - No "disable new registrations" switch exists (Section E).
- Risks:
  - `bt_` is an allowed prefix and other local sessions use `bt_*` databases. The existing-database refusal is what protects them.
  - `--dump-file` keeps a file with player data.
- Rollback: revert the commit. It only adds a dev tool, tests and docs.

## Update 2027-01-01 (player career system, P0 section 8; branch feat/player-careers, PRI-169)
- Built: per-match player stats written in the same transaction as each result (exactly once: stats insert `on conflict do nothing returning`, career totals only move for rows actually inserted); career totals, high score and best bowling; player of the match per fixture; season awards (most runs, most wickets, player of the season) under versioned `awards-v1`; titles for the champion's players who appeared (`honours-v1`); milestones (runs, wickets, matches, first fifty/hundred/potm, hauls), each reached once; transfer history with from club, to club and price for auctions, and from/to for trades, release, retirement, starter and academy; `players.retired_at` and a searchable retired archive with keyset paging.
- Migration 0038 (additive; backfills only certain links). `down_revision` is "0034" on origin; rebase to "0037" once 0035 to 0037 land.
- API: GET /v1/players/{id}/career (any signed-in manager; public cricket facts only), GET /v1/retired-players, GET /v1/seasons/{id}/awards (same visibility as standings). Strict contracts; OpenAPI snapshot regenerated.
- Web: Career section on the player profile; Awards on the season result; Retired players archive with search in Club history.
- Match engine, weights and golden tests untouched: stats are read from the finished scorecard only.
- Commands run (executed): backend ruff clean, mypy strict clean, pytest 432 passed 3 skipped (6 new career tests); web tsc clean, lint 0 errors, check:colors pass, unit 28 passed, e2e 9 passed, e2e:api 19 passed against a local API (1 new career flow + 2 new axe scans).
- Not done / limits: careers start from this release (older matches kept no per-player lines); older auction/trade history rows without a single certain match keep no price; the global calendar and phases were added in the follow-up below; the populated career view was only checked through tests, not visually on staging.
- Rollback: migration 0043 (on 0042); `alembic downgrade 0042` drops the new tables and columns; revert the branch.
- Follow-up, same branch (founder asked to complete the list): global ageing calendar and career phases.
  - `aging-calendar-v1` (`domains/players/calendar.py`): every player ages at the same instant, the start of each 364-day game year counted from 2026-12-28 00:00 UTC. `players.age_year` (added in migration 0043, backfilled to the current game year) is the last year aged into and is the idempotency key: one year per player per transaction, a player behind catches up one year per pass, a replay ages nobody twice. Database clock only.
  - `career-phases-v1`: development (to 25, training still earns at least 100 points), prime (26 to 29), decline (30 on, the engine's ageing step lowers attributes). Labels only; a parametrised test pins the bounds to v3, v4, v5 and v6 for ages 15 to 45.
  - Balancing evidence: the engine's ageing step and rates are unchanged (one year per 364 days, same attribute maths). The only gameplay effect is a one-time transition: each existing player's next birthday moves by 0 to 364 days to the shared boundary (2027-12-27). No economic value changed; no flag.
  - API: career adds `phase`, `phase_policy` and `next_ageing_at` (null once retired). Web: the player's career shows the phase track and the shared next ageing date.
  - Also fixed a pre-existing test flake in `test_market_discovery` (random starter squads: about 1 in 150 cannot sell their two weakest players; the helper now picks the first legal player, same rule as the API). Simulated 4,000 starter squads; 0 of 60 module runs fail after the fix (2 of 40 before).
  - Commands run (executed): backend ruff clean, mypy clean (91 files), pytest 532 passed 2 skipped; migration round trip upgrade, downgrade 0037, upgrade, single head; web tsc clean, lint 0 errors, check:colors pass; unit 26 passed 2 failed and e2e:api 17 passed 2 failed, all four failures pre-existing on the base branch (sample player missing `bat_hand`/`bowl_style`; axe label mismatch on Home and Wallet), fixes held by another session.
## Update 2027-01-01 (market intelligence and detailed player profiles)
- What: read-only guidance for buying and a detailed profile for every player. No migration, no engine change, no economic value changed, no flag changed.
- Market intelligence (auction page panel plus three screens):
  - On every live auction you are not selling: bid budget (purse left if your typed maximum is held, purse held in other bids, squad places), recruitment risks, squad fit and rank in role, match strengths against your squad (death overs, control, against pace, against spin, under pressure) using the public engine weights, the replacement with skill differences, development room and years before decline, and comparable sales.
  - Valuation, confidence and price history were already on the page (price guide, transfer history) and are reused.
  - New screens: `compare?ids=` (2 or 3 players, only your own or players up for auction), `trends` (median price by role and rating band, 4 weeks, a price only with 3 or more sales), `review` (your signings: price paid, training gained, resale net of fee or typical value today).
  - Endpoints: `GET /v1/market/auctions/{id}/insight`, `/v1/market/trends`, `/v1/players/compare`, `/v1/me/transfer-review`.
  - Privacy: prices are aggregates. No club names on comparables, no rival bids or maxima, no retirement age.
- Detailed player profiles:
  - `player?p=<id>` for any player, linked from the auction page, comparables, compare, transfer review and a club's best players. The own-squad profile gains identity rows and a link to it.
  - Shows name, portrait, age, fictional home region, franchise (links to the club), primary and derived secondary role, batting hand, bowling style, rating, potential, career stage, and the 8 engine attributes grouped by batting, bowling and all phases, each with what it does in a match.
  - Full skills and potential show only for your own players and players up for auction. Other clubs' players show identity, role, age and rating.
  - Endpoint: `GET /v1/players/{id}/profile`.
- Not shown on purpose:
  - Form: the column is always 0 and no engine reads it.
  - Technique as a separate skill: it would add no engine depth. Batting, power and pace and spin handling already cover it.
- Honest gaps:
  - Batting hand, bowling style and region are derived from the player id with a fixed rule (`id-v1`). They are not stored and do not affect matches.
  - Transfer review cannot show match performance per player, and form cannot exist, until per-player match stats are recorded. That needs migration 0037, which waits until 0035 and 0036 are pushed (rule 6).
  - Trends and transfer review were only seen in their empty states in the browser. Their filled states are covered by API tests.
- Also fixed:
  - Auction page: the bid stepper squeezed the minus and plus buttons to 7 to 11 px at phone width. The input card now has `minWidth: 0` and the input `size={1}`. Measured after the fix: 52 px buttons.
  - Test flake: comparable-sale helpers retyped players on one seller until its squad was unbalanced. They now use a fresh seller for each sale: 20 of 20 repeated runs clean.
- Changed files:
  - New:
    - `backend/app/domains/market/insight.py`
    - `backend/app/domains/players/profile.py`
    - `backend/tests/api/test_market_insight.py`
    - `backend/tests/api/test_player_profile.py`
    - `apps/boundary/src/api/intel.ts`
    - `apps/boundary/src/screens/server/market/{Intel,Compare,Trends,Review}.tsx`
    - `apps/boundary/src/screens/server/profile/PlayerCard.tsx`
  - Changed:
    - `backend/app/api/v1.py`
    - `backend/app/contracts/v1.py`
    - `packages/contracts/openapi.json`
    - `apps/boundary/src/registry.ts`
    - `apps/boundary/src/screens/server/market/{Bid,Market}.tsx`
    - `apps/boundary/src/screens/server/market/index.ts`
    - `apps/boundary/src/screens/server/profile/{Profile.tsx,index.ts}`
    - `apps/boundary/src/screens/server/ClubHistory.tsx`
    - `docs/status.md`
- Evidence (executed):
  - Backend: full suite 418 passed, 0 failed (4 min 53 s); ruff clean; mypy "no issues found in 85 source files"; OpenAPI export `--check` exit 0.
  - Web: `tsc` exit 0; eslint 0 errors (5 warnings, the schema-and-type naming pattern already used in `api/client.ts`).
  - Local browser at 412 px (local API, JWKS and database, not staging): auction panel, compare, player profile, trends, review and own-squad profile rendered; no horizontal scroll; no console errors.
- Tests were written after the implementation for the player profile, and first for market intelligence.
- Risks:
  - Signals use the public engine weights for v3 to v6. A future engine version with new weights needs these formulas updated.
  - Comparables and trends are thin until real sales exist.
  - Not a certification.
- Rollback: revert the files above. No migration and no data change.

## 2027-01-01 — Player specialisations (spec section 7), engine v7 behind a default-off flag
- What: 20 specialisations (8 batting, 8 bowling, 4 all-rounder), derived from each player's skills and permanent bowling type. Nothing is stored, bought or rerolled; a label changes only when skills change through training or ageing. The derivation is the same function engine v7 uses in matches, so what the screen says is what the match does.
- Engine: new version v7 = v6 plus small situation-only shifts (for example, a death-overs specialist concedes fewer boundaries in overs 16 to 20 and gets no help in the powerplay), plus a fitted per-phase counterweight so league-wide totals stay at v6 levels. v3 to v6 are untouched. Matches keep their engine version, so in-flight matches and replays are unaffected. Flag `engine_v7` (migration 0039) defaults off.
- Screens: player profile "Best used as" card (only where the skill sheet is visible) with an honest note saying whether matches use it yet; market rows show the top specialisation; the bid page shows chips. Trade offers carry them in the data, but the trade screen and the live bowler picker do not show them yet.
- Balancing evidence: Tempo doc "Engine v7: player specialisations, balancing report" (aggregate simulation only).
- Files:
  - New:
    - `backend/app/engine/v7/{__init__.py,engine.py,cricket-baseline.json}`
    - `backend/app/domains/players/specialisations.py`
    - `backend/alembic/versions/0039_engine_v7_flag.py`
    - `backend/scripts/specialisation_balance.py`
    - `backend/tests/golden/test_v7_engine.py`, `backend/tests/golden/fixtures/v7_golden.json`
    - `backend/tests/api/test_specialisations.py`
    - `apps/boundary/src/screens/server/Specialisations.tsx`
  - Changed:
    - `backend/app/engine/registry.py`
    - `backend/app/domains/players/profile.py`
    - `backend/app/domains/market/{auctions,trades}.py`
    - `backend/app/contracts/v1.py` (specialisation hunks only)
    - `backend/pyproject.toml`
    - `backend/tests/api/{test_engine_version,test_player_profile}.py`
    - `backend/tests/golden/test_live_snapshots.py`
    - `packages/contracts/openapi.json`
    - `apps/boundary/src/api/{client,intel}.ts`
    - `apps/boundary/src/screens/server/market/{AuctionRow,Bid}.tsx`
    - `apps/boundary/src/screens/server/profile/{PlayerCard,Profile}.tsx`
    - `docs/status.md`
- Evidence (executed, clean copy of HEAD cb87a69 plus only these changes):
  - Backend: full suite 509 passed, 2 skipped, 0 failed on a fresh database; ruff clean; mypy "no issues found in 88 source files"; OpenAPI export OK.
  - One earlier full run had 1 intermittent failure in `test_market_discovery.py::test_my_bids_states`, a file this change does not touch. It then passed 15 of 15 times alone and in the next full run.
  - Web: tsc clean; Floodlight colour check passed; `build:web` OK; static Playwright 9 passed.
  - Signed-in Playwright against a private local API: 13 passed, 1 skipped, 2 failed. Both failures are axe label-content-name-mismatch on Home and Wallet, which already fail at HEAD in screens this change does not touch.
  - Local browser at 390 px: the profile "Best used as" card and the bid-page chips (Fast bowler, Strike bowler) rendered in Floodlight colours.
- Risks:
  - Balancing is simulation evidence, not certification.
  - Specialisations are shown only where the skill sheet is visible; other clubs' players show them only once listed.
  - Migration 0039 follows 0037 because the squad-management migration (0038, another session) is not committed yet; when it is, it must point at 0039 so there is one head. Bowling plans use only engine functions that v7 keeps identical.
- Rollback: turn `engine_v7` off (new matches go back to v6), or `alembic downgrade 0037` to remove the flag, then revert the files above.
- Founder gate: approval needed before turning `engine_v7` on, staging first.
- Update 2027-01-01, staging only (founder approved "yes", production untouched):
  - Staging database migrated 0034 to 0039 (0035 club identity, 0036 league invites, 0037 player styles, 0039 engine_v7 flag; all additive). All 4,636 staging players have a batting hand and bowling type.
  - Staging API redeployed by the founder; staging web published from 8f0ee7e.
  - `engine_v7` switched on in staging only. Checked against the staging database: a new match would start on v7 and profiles show the "results" note. No match was started (the match test is the founder's).
  - Staging played v3 before this, so v7 there also brings the v4 to v6 balance changes.
  - Trade offer and counter rows now show each player's best specialisation (8f0ee7e). The live bowler picker still does not.
  - CI at 8f0ee7e: backend, web, e2e, mobile and reference pass; e2e-api fails only the two older axe checks on Home and Wallet.
  - Staging rollback: `update feature_flags set enabled = false where name = 'engine_v7'`. New matches go back to v3, and matches already started keep their version.
- Update 2027-01-01, live pickers: the live match bowler picker and the next-batter picker name each player's strongest bowling or batting specialisation (for example "Asha Rao, death-overs specialist, 2 overs left"). The codes come from the match's kick-off snapshot, with the same rule the engine plays, and only for the viewer's own players.
  - Files: `backend/app/domains/match/live.py`, `backend/app/domains/players/specialisations.py` (`match_codes`), `backend/app/contracts/v1.py` (`LivePlayer.specialisations`), `packages/contracts/openapi.json`, `backend/tests/api/test_live_match.py` (new test), `apps/boundary/src/api/client.ts`, `apps/boundary/src/screens/server/Specialisations.tsx` (`bestSpec`), `apps/boundary/src/screens/server/league/Match.tsx`.
  - Evidence: full backend suite 533 passed, 2 skipped on a fresh database; ruff and mypy clean; tsc clean; colour check passed; web unit tests 28 passed. Not browser-checked in a live match, because matches are the founder's test.
  - Rollback: revert this commit. It is display only, with no migration and no engine change.

## 2027-01-01 — Squad management (spec section 9, P0)
- What:
  - Squad list: 16 to 22 capacity line, filters, XI and Impact tags, a Squad tools bar, and a compare mode for 2 or 3 of your own players.
  - Leadership: a designated wicketkeeper alongside captain and vice-captain. It is display only; matches still only require a keeper in the XI.
  - Squad analysis screen: balance by role, strength, weaknesses, bench cover and a recommended XI (balanced, spin or pace).
  - Saved line-ups: up to the policy maximum, with rename, delete and "Make main". Each league can use a preset; if a preset can't be used at kick-off, the main line-up plays and an inbox note explains why (no forfeits).
  - Bowlers by phase: up to 3 preferred bowlers each for powerplay, middle and death. The plan is saved, but the match engine ignores it until the `bowling_plans` flag is on (default off). While the flag is on, the plan is captured in the immutable match origin at kick-off.
- Already present before this work: roster, XI, 5 Impact nominees, Impact Player, batting order, captain and vice-captain, sell, release, validation and the automatic fallback line-up.
- Migration: `0041_squad_management` follows `0039_engine_v7_flag`. It was renumbered from 0038 so that 0039 could land first; there is one alembic head.
- Files:
  - New:
    - `backend/alembic/versions/0041_squad_management.py`
    - `backend/app/api/squad.py`, `backend/app/contracts/squad.py`
    - `backend/app/domains/squad/{__init__,rules,analysis,presets}.py`, `backend/app/domains/match/policy.py`
    - `backend/tests/api/test_squad_management.py`, `backend/tests/golden/test_bowling_plan.py`
    - `apps/boundary/src/api/squad.ts`
    - `apps/boundary/src/screens/server/squad/{Analysis,Lineups,BowlPlan}.tsx`
  - Changed:
    - `backend/app/{main.py,api/v1.py,contracts/v1.py}`
    - `backend/app/domains/{clubs/tactics.py,clubs/inbox.py,leagues/season_run.py,match/live.py,players/starter.py}`
    - `packages/contracts/openapi.json`
    - `apps/boundary/src/{registry.ts,api/client.ts}`
    - `apps/boundary/src/screens/server/{SquadList,TutorialCard,WalletHistory}.tsx`, `home/Desk.tsx`, `squad/{Captain,Lineup,Plan,index}.*`
    - `apps/boundary/e2e-api/signed-in.spec.ts`, `apps/boundary/unit/client.spec.ts`
- Evidence (executed locally):
  - Web: tsc clean; lint 0 errors; Floodlight colour check passed; unit 28 passed.
  - Signed-in Playwright on a fresh local database: 24 passed. This includes 4 new squad flows and axe scans of Home, Squad, Market, League, Wallet, Squad analysis, Saved line-ups, Bowlers by phase and Captaincy.
  - The axe fixes on Home (tutorial), Desk, Wallet and Captaincy clear the label-content-name-mismatch failures noted in the entry above.
  - Backend: squad management 10 passed (5 runs in a row); bowling plan golden 13 passed. Full-suite result is in the commit or PR notes.
- Risks:
  - Bowling plans do nothing in matches until the flag is turned on. That needs balancing evidence and founder approval.
  - The recommended XI uses ratings and roles only; it ignores the pitch and the opposition.
  - Guests can't save presets.
- Rollback: `alembic downgrade 0039` drops the preset tables and the two club_tactics columns; then revert the files above.
- Founder gate: approval needed before turning `bowling_plans` on, staging first.

## 2027-01-01 — The test setup is now also the main app (founder decision)
- Founder chose "Make test the main app": one free server, one database and one website. There is no separate production copy. Changes are tested locally first, then published.
- Web: published from 3abc06b to the Cloudflare Pages production branch (`design/floodlight-canvas-and-web`), so https://boundary-web.pages.dev now serves the app. https://staging.boundary-web.pages.dev still works as an alias for test builds. A stray preview alias `main.boundary-web.pages.dev` was also created by mistake; it is harmless.
- Server: the same Render service `boundary-api-staging` and the same Supabase database. `render.yaml` CORS_ORIGINS now lists both web addresses. The live Render setting must be changed by the founder; until then, API calls from boundary-web.pages.dev are refused (checked: preflight 400 for the new address, 200 for staging).
- Google sign-in on the new address needs `https://boundary-web.pages.dev/**` in the Supabase Auth redirect list. Email code sign-in needs no change.
- Risks: no separate test copy, so a bad publish reaches players directly. Player data and staging test data are the same database. engine_v7 is on.
- Rollback: republish an earlier build with `wrangler pages deploy ... --branch design/floodlight-canvas-and-web`, or roll back in the Cloudflare Pages dashboard. Removing the new address from CORS_ORIGINS stops it talking to the server.

## 2027-01-01: Minimum age 13+ (founder decision)
- Decision: the founder chose a minimum age of 13+ (replaces the 18+ candidate in `docs/RELEASE_GATES.md`).
- Built: the web Welcome screen (`apps/boundary/src/screens/auth.tsx`) has an "I am 13 or older" checkbox. Continue with Google, Email me a code and Enter stay disabled until it is ticked, with the note "You must be 13 or older to play Boundary."
- Docs: `docs/RELEASE_GATES.md` decision 4 marked decided, with the open legal follow-ups; `docs/legal/privacy-notice-DRAFT.md` says 13 or over, with a counsel note on under-18 parental consent in India.
- Evidence (executed): see the PR. New e2e test `sign-in stays locked until the person confirms they are 13 or older` failed before the change and passes after; the demo sign-in and e2e:api sign-in now tick the box.
- Not covered:
  - The confirmation is a client-side self-declaration. It is not stored on the server yet: that needs an `accounts` column and so a migration, which waits for 0035/0036 from another session.
  - No parental-consent flow. India's DPDP children's rules (about May 2027, secondary sources) would require one for 13 to 17 year olds; founder and counsel to decide before they apply.
  - Rewarded ads and sponsor offers must stay off while minors cannot be told apart (both default off today).
- Risks: an under-13 can still tick the box; self-declaration is the common standard but is not verification.
- Rollback: revert the commit (UI, tests and docs only).

- Update: founder set CORS_ORIGINS in Render and redeployed; preflight from https://boundary-web.pages.dev returns 200.

## Training suggestions and skill history (P0 section 10 gaps, 2027-01-01)
- Section 10 audit: 13 of 16 items were already built. The gaps were: training recommendations (missing), "upcoming improvement opportunities" (partial) and a per-player training history (partial; ageing changed skills without recording values).
- Built:
  - Suggested training: the training page marks one skill per player "Suggested" with one or two plain reasons. Advice only, uses only the manager's own squad, never changes a player. Score = role weight + squad group's weakest skill + ready-to-upgrade + room to grow (see `development.py`). No suggestion, with a reason, when already trained this week, at the 4-point cycle cap, or every skill is at potential.
  - Upcoming improvements: each skill says "next session: +1" when the next session raises it (not promised if the cycle cap blocks it).
  - Skill history: training sessions and age changes for this player while at your club, newest first. Another club's sessions stay private.
  - Migration 0042 (down_revision 0041): `player_attribute_changes` table, written by the ageing worker in the same transaction. Older age changes are not reconstructed.
- No gameplay change: the frozen V3 `train` and `age_player` are untouched; the engine version is unchanged.
- Files:
  - New: `backend/alembic/versions/0042_attribute_changes.py`, `backend/app/domains/players/development.py`, `backend/tests/api/test_training_development.py`
  - Changed: `backend/app/domains/players/{training,aging}.py`, `backend/app/contracts/v1.py`, `packages/contracts/openapi.json`, `apps/boundary/src/api/squadExtra.ts`, `apps/boundary/src/screens/server/profile/Training.tsx`
- Evidence (executed locally, fresh database): new tests 5 passed; full backend suite 538 passed, 2 skipped; ruff clean; mypy no issues (96 files). Web: tsc clean, lint 0 errors, colour check passed, unit 28 passed. New signed-in browser test (suggest, train, history) and an axe scan of Training passed against a local API (4 passed).
- Risks: the suggestion is a simple rule, not a forecast; it ignores upcoming fixtures and pitch. One extra squad query per training page load.
- Rollback: `alembic downgrade 0041` drops the table; revert the files above. The web falls back safely (new fields are optional in the client).
- Deployed (2027-01-01): the shared DB was migrated to 0042 from a clean worktree; the web from e461ac0 was published to boundary-web.pages.dev and the staging alias; the founder deployed the API on Render. Checked live: the API's openapi has next_session_upgrade, recommendation_note and SkillChange; health/ready 200; training without sign-in 401; CORS 200 for the main site; the live web bundle contains the new training screen. CI on e461ac0 passed. Not checked: a signed-in view of the live training page (no test account on the main app).
- Human check in the Tempo browser (2027-01-01, founder's club, look only): Home, Training for three players (suggestion card, "Suggested" chip, "next session: +1", empty skill history), player profile, Squad and Club all loaded with 0 page errors. Found one visual bug on Home, fixed below.

## Home: Fixtures card art no longer covers text (2027-01-01)

- Bug (seen live): the stadium picture was drawn behind the whole Fixtures card. When "Play now" and "Find a league" made the card taller, the picture stretched: a floodlight covered the "Fixtures" label and the crowd arc ran through the "Starts in 10 minutes" text and the "Find a league" button.
- Fix: the card now has a plain floodlit sky with two faint beams behind the text, and the crowd arc and pitch sit in a 44px strip below the content, so nothing busy is behind words at any height. The "Fixtures" label no longer stretches across the card. Same Floodlight colours, no shadows.
- Changed: `apps/boundary/src/screens/server/home/Desk.tsx`
- Evidence (executed in a clean worktree): tsc clean; colour check passed; lint 0 errors; unit 28 passed; signed-in browser tests against a local API (home and squad, training, axe Training) 3 passed; screenshots of the card at 390px, 320px and 1.5x text show no overlap and 0 page errors. The next-match version of the card was not viewed (that needs a scheduled fixture, and matches are left to the founder).
- Risks: visual only. Rollback: revert the file.
- Deployed (2027-01-01): web from 97f67ce (includes PR #11 Squad fixes) published to boundary-web.pages.dev and the staging alias. Human check in the Tempo browser on the founder's club (look only): the Fixtures card shows no art behind any text; Squad XI filter shows 11 players with XI tags; Training still shows the suggestion; 0 page errors.

## Player careers deployed; missing-chunk fix (2027-01-01)

- Shared database migrated 0042 → 0043 (careers: `age_year`, retirement columns). Before: read-only CSV snapshot of all 56 tables (17,158 rows), restored into a local database at 0042 with every count equal; then 0043 up, down and up again on that copy. After: version 0043, 4,636 players with `age_year` 0, `/health/ready` 200. The snapshot is in a session scratch folder, not durable storage.
- API: the founder redeployed Render from e2c163a (PR #9). Checked: openapi has `/v1/players/{player_id}/career`, `/v1/retired-players` and `/v1/seasons/{season_id}/awards`; `CareerOut.phase` is development/prime/decline/retired; `/v1/retired-players` without sign-in returns 401.
- Bug found while testing staging: Cloudflare Pages answered a missing `/_expo/static/*.js` chunk with `index.html`, status 200, under the `immutable` cache header. A tab open across a deploy (or a load while a deploy spreads) kept HTML as a script and stayed blank ("MIME type text/html"). The service worker also cached it.
- Fix (PR #12, merged b11e10f): removed the `/* /index.html 200` rule from `public/_redirects` (Pages' own SPA fallback still serves `index.html`); `web-postbuild.js` writes `dist/_expo/static/404.html` so missing chunks get a real 404 (`no-store`); `sw.js` caches and serves only 2xx responses whose content type matches the file, and refetches with `cache: "reload"` when the HTTP cache returns the wrong type. CI passed (6 jobs). No automated test covers Pages routing; checked by hand on a preview deploy: `/`, `/s01`, `/s16/abc` 200 HTML; real chunk 200 JS; missing chunk 404.
- Web from b11e10f published to the staging alias and boundary-web.pages.dev (`check-dist-secrets` ok, 15 files; served `index.html` matches the build). Missing chunk on both: 404.
- Human check in the Tempo browser (founder's club, look only, 0 page errors): Club history shows the retired-players search and "No player has retired yet. Players retire between ages 35 and 41."; a 30-year-old's profile shows Career phase Decline, the three-step phase track and "Every player in the game ages together; next on 27 Dec 2027."; a 20-year-old shows Development and "Training earns the most skill points."; Home and Squad load; the service worker cache holds 11 entries, none HTML in place of JS. Not seen: season awards and a retired player (no finished season or retirement exists yet).
- Seen, not fixed: a profile opened from Club history highlights the Market tab; the profile header says "Veteran" at 30 while the career panel says "Decline".
- Rollback: web: republish the previous build (or revert b11e10f and redeploy). API: redeploy the previous Render commit. Database: `alembic downgrade 0042` (drops the career columns; careers data since the deploy is lost).

## Pitch and match conditions (P0 section 13, 2027-01-01)
- Spec items and what was built:
  - Pace, spin and balanced pitches: already in every engine (v3 to v7). Spinners take wickets more often on spin pitches, fast bowlers on pace pitches, and automatic captaincy leans on a spinner on a spin pitch. Unchanged.
  - Pre-match pitch report: new card in the fixture lobby with an original pitch-strip drawing (Floodlight colours, no photos, no real grounds), the pitch name, what it does, a note that each pitch plays slightly easier or harder on the day (hidden until play starts) and "How the toss works".
  - Pitch-specific lineup advice: "Recommended XI for this pitch" opens Squad analysis already set to that pitch (`analysis?variant=spin|pace`).
  - Condition-aware simulation: the match is played on the published pitch (live and automatic). A golden test pins, for every engine version and 40 seeds times 3 pitches, that a match on an assigned pitch is ball-for-ball identical to the same engine drawing that pitch. No weight, random stream or rule changed, so the engine version is unchanged.
  - Equal access: the pitch is stored on the fixture and returned by the same fixtures and calendar endpoints to both managers (and anyone allowed to see the season). Private seasons stay 404 for outsiders. The pitch is chosen with no link to the match seed, so it reveals nothing about future balls.
  - Balanced assignment across competitions: each new pitch is the one both clubs have had least across all their fixtures (ties: least used overall, then random).
  - Toss and innings by published rules: `GET /v1/rules/conditions` returns the same rule text for everyone (toss once at kick-off, never re-tossed; 15 seconds to choose in a live match; otherwise spin pitch: winner bats, else fields). These are the existing rules, now written down and shown.
  - Out of scope (post-MVP by the spec): weather, dew, rain and pitch wear.
- Flag `pitch_reports`, default OFF. Off: nothing changes (fixtures have no pitch, the engine draws at kick-off as before). On: new fixtures get a pitch when scheduled; a worker sweep publishes pitches for upcoming fixtures that have none; kick-off publishes one if it is still missing. Matches already played or live are never given a pitch afterwards.
- Migration 0044 (down_revision 0043): `fixtures.pitch` and `matches.pitch` (nullable, checked), a trigger that refuses to change or clear a fixture pitch once set, and the flag row.
- Files:
  - New: `backend/alembic/versions/0044_pitch_conditions.py`, `backend/app/domains/match/conditions.py`, `backend/tests/golden/test_pitch_conditions.py`, `backend/tests/api/test_pitch_conditions.py`, `scripts/pitch_balance_report.py`, `apps/boundary/src/screens/server/league/PitchReport.tsx`
  - Changed: `backend/app/domains/leagues/{schedule,season_run}.py`, `backend/app/domains/match/live.py`, `backend/app/domains/squad/analysis.py`, `backend/app/workers/runner.py`, `backend/app/api/v1.py`, `backend/app/contracts/v1.py`, `backend/dev/e2e_seed.py`, `packages/contracts/openapi.json`, `apps/boundary/src/api/{client,offline}.ts`, `apps/boundary/src/screens/server/league/{Match,League}.tsx`, `apps/boundary/src/screens/server/squad/Analysis.tsx`, `apps/boundary/src/screens/desktop/Live.tsx`, `apps/boundary/e2e-api/signed-in.spec.ts`
- Balance evidence (`scripts/pitch_balance_report.py`, fixed seeds, 200 clubs, 300 overlapping 8-club competitions): independent draw gives each club an average spread of 9.0 between its most and least common pitch (p95 18, worst 25); balanced assignment gives 0.88 (p95 2, worst 3). Overall shares stay about one third each either way. v7 toss-winner win rate over 600 seeds: balanced 52.2%, pace 51.7%, spin 46.3%. These come from the engine's existing toss rule, not from this change. The spin figure is about 1.8 standard errors below 50% and is worth watching.
- Risks:
  - A club can see its pitch days ahead and tune its XI. That is the point of the feature, and both sides see it equally.
  - Balance counts every fixture a club ever had, so a long-standing imbalance from before the flag is evened out gradually, not at once.
  - The worker sweep assigns at most 200 fixtures per tick.
- Checks run locally on 2027-01-01, with output: full backend suite 603 passed, 2 skipped (was 538 before the last slices); the 24 new pitch tests passed; ruff clean; mypy --strict found no issues in 101 files; web typecheck clean; lint 0 errors (warnings all pre-existing); check:colors passed (no green); test:unit 28 passed. The two new e2e-api tests run in CI.
- Rollback: turn `pitch_reports` off (new fixtures stop getting pitches; already published ones keep theirs and are still honoured). For a full rollback, run `alembic downgrade 0043` and revert the files. Live origins that carry a pitch then replay on the engine's own draw, so roll back only when no match with a published pitch is in flight.

## Player form (spec section 11, P0, 2027-01-01)
- Built (policy form-v1, `backend/app/domains/players/form.py`, every number in one versioned `FormPolicy`):
  - Recent form indicator: In form / Good form / Neutral / Poor form / Out of form, with a Rising / Falling / Steady trend. Shown on the player profile, as tags in the Squad list, as arrows on Line-up tiles, and in Squad analysis.
  - Last five eligible matches: league and playoff matches where the player batted or bowled at least an over, newest weighted most (5,4,3,2,1). Profile lists them with score line, result and per-match form.
  - Batting form: runs against the role's expected score (top order 26, middle 22, lower middle 14, tail 6), strike rate against that match's own scoring rate adjusted for role (Anchor slower, Finisher faster), a small reward for not out and a penalty for a cheap duck.
  - Bowling form: wickets per over bowled and economy against that match's scoring rate (needs 6+ balls).
  - Context: role, match scoring rate, and opposition strength (average XI rating at the time, stored with each result; up to ±25% for a 40-point gap). All-rounders count both; bowlers mostly bowling; batters mostly batting.
  - Recovery: after 3 days without a match, form halves every 10 days back towards neutral.
  - Selection hints: Line-up shows "In form, not in your XI" and "Out of form in your XI"; Squad analysis has a Form section with "Could come in for X" and "Best cover" lines. Hints only: nothing changes until the manager saves.
  - Insufficient data: neutral with a plain reason until 3 eligible matches; batting or bowling form needs 2 samples each.
  - Limited simulation effect: at most ±2 batting and bowling points, applied only to the copy of the team built at kick-off, behind the `form_effects` flag, which is OFF. Players' stored ratings are never changed. Match origins stay immutable; the team records `form_policy` when the flag is on.
- Migration 0045 (down 0044; renumbered after pitch conditions took 0044): nullable `bat_pos`, `team_rating`, `opp_rating` on `player_match_stats` (written in the same transaction as the result), and the `form_effects` flag (default off). Older rows read as neutral context.
- API: `GET /v1/players/{id}/form` (any signed-in manager; only public match stats), `GET /v1/club/form` (own club), `form` block in `GET /v1/club/analysis`.
- Files:
  - New: `backend/alembic/versions/0045_player_form.py`, `backend/app/domains/players/form.py`, `backend/tests/api/test_player_form.py`, `apps/boundary/src/screens/server/profile/Form.tsx`
  - Changed: `backend/app/domains/players/career.py`, `backend/app/domains/leagues/season_run.py`, `backend/app/domains/squad/analysis.py`, `backend/app/contracts/{careers,squad}.py`, `backend/app/api/careers.py`, `packages/contracts/openapi.json`, `apps/boundary/src/api/{careers,squad}.ts`, `apps/boundary/src/screens/server/{SquadList.tsx,profile/Profile.tsx,squad/Lineup.tsx,squad/Analysis.tsx}`, `apps/boundary/e2e-api/signed-in.spec.ts`
- Evidence (executed locally, fresh databases):
  - New backend tests: 14 passed (rules, window, role and opposition normalisation, recovery, trend, effect cap, context recorded, endpoints and privacy, flag off changes nothing, flag on nudges at most 2 and leaves `players` unchanged).
  - Balance (v7 engine, 300 seeded matches each, same squads): even 0.493; one side at maximum form (+2 everywhere) 0.560; one side +8 ability 0.677. Maximum form is worth well under ability.
  - Full backend suite 593 passed, 2 skipped; ruff clean; mypy (CI config) no issues in 101 files.
  - Web (clean worktree): tsc clean, colour check passed, lint 0 errors, unit 28 passed. Signed-in browser tests against a local API: 31 passed, 1 skipped (live match, needs a started match), including the new form test and axe scans of Home, Squad, Squad analysis, Line-ups and Player profile. Screenshots at 390px, 320px and 1.5x text: no sideways scroll.
- After merging pitch conditions (PR #14) and renumbering to 0045, re-run on fresh databases: backend 617 passed, 2 skipped; ruff and mypy clean; web tsc, colours, lint 0 errors, unit 28 passed; signed-in browser tests 32 passed, 2 skipped (live matches).
- Not covered: the non-neutral form tags were not seen in a browser locally (the seed has no played matches, and matches are left to the founder); they are covered by backend tests and will show on the live club once it has 3+ matches. Form with the flag on has not been played in a live match.
- Phase gate: turning `form_effects` on changes match outcomes (balance above). Needs founder approval; off until then.
- Risks: the expected-score tables are a first estimate; tune after real matches. Two extra reads per Squad/Line-up load (club form).
- Rollback: `alembic downgrade 0044` drops the columns and the flag; revert the files above. With the flag off, no match is affected.
- Deployed (2027-01-01): shared DB migrated to 0045 from a clean worktree (columns present, flag off); web from ecb2487 published to boundary-web.pages.dev and the staging alias (served index.html matches the build; check-dist-secrets ok; a missing chunk still returns 404).
- Founder decision (2027-01-01, "please turn it on"): `form_effects` switched ON in the shared database after reviewing the balance evidence (even 49%, top form 56%, +8 ability 68%). It applies only to matches that start afterwards, and only once the API runs the 0045 code (Render Manual Deploy). It changes only the copy of the team built at kick-off (at most ±2 batting and bowling points); stored ratings are unchanged, and matches already started keep their origin. Rollback: `update feature_flags set enabled = false where name = 'form_effects'`.
- API live (2027-01-01): `GET /v1/club/form` now answers 401 without sign-in, where it used to answer 404, so the Render deploy is running the 0045 code. Human check on boundary-web.pages.dev, club RR, 390 px wide, looking only (nothing pressed that changes state):
  - Player profile (Yash Mehta): the Form panel shows "Neutral", "No competitive matches yet…", "Last five matches" with its empty-state text, and the footnote.
  - Squad analysis: the Form section shows "0 of your XI are in good form" and "No form changes to suggest…".
  - Squad list and Line-up: no form tags and no hint card, as expected with no league matches played.
  - No horizontal scroll and no page errors on any of these screens.
  - Form with real numbers is not yet seen live; it appears after 3 league matches (the founder's match test).


### Pitch conditions: staging deploy and human check (2027-01-01)
- PR #14 merged (ac774b6) after all six CI checks passed, including e2e-api with the two new pitch tests (lobby pitch report with an axe scan, and Analysis opening on the linked variant).
- Shared staging database migrated 0043 → 0044. Before: read-only CSV snapshot of all 61 tables (17,177 rows, version 0043) in one REPEATABLE READ transaction, kept in a local cache folder (not durable storage). After: version 0044, `fixtures.pitch` and `matches.pitch` present, 0 fixtures exist so nothing needed a backfill.
- Flag `pitch_reports` turned ON in staging only (the old API ignores it). Rollback: turn it off.
- Web published from ac774b6 to Pages branches `design/floodlight-canvas-and-web` and `staging`.
- Update (later on 2027-01-01): the founder redeployed the staging API. `/v1/rules/conditions` now returns 401 without a token (the route exists) and Squad analysis shows the new note ("Pick the variant that matches your next pitch ..."), checked in the Tempo browser. The pitch report card and the calendar pitch chip still need a live look once a league on staging has fixtures.
- Human check in the Tempo browser (https://boundary-web.pages.dev, signed in as RR, 390 px wide): Home, Leagues and Squad analysis load and read correctly. `analysis?variant=spin` opens with Spin selected and the XI adds an extra spinner; `variant=pace` opens with Pace selected. RR's league (Jamshedpur Open League) is still recruiting, so there is no fixture lobby to open: the pitch report card and league row chip were not seen on the live site yet. They are covered by the CI e2e-api test against a local API. Check them again after the API redeploy, once a season starts.

## 2027-01-01: web shell port (header, tab bar, section heading) and live canvas
- Changed: production `Phone` shell now has the AppHeader (crest, club, purse, coins, bell; server purse in lakh, offline prototype in CR), the TabBar (Home, Auction, Squad, Leagues, Club) and the silver section heading, all ported from `apps/mobile` in the old navy/cyan/gold look at the owner's request. `nav.ts` gained `useParams`/`ParamsCtx` so screens no longer import expo-router directly (lets the canvas render production screens). Canvas `boundary-web-and-app` renders production screens live.
- Files: apps/boundary/src/ui/{AppHeader,PhoneHeader,TabBar,kit}.tsx, src/nav.ts, src/app/_layout.tsx, 8 screens (useParams), squad Home x2, package.json (`canvas:preview`); canvas folder files under tempo/designs/canvases/boundary-web-and-app.
- Evidence: `npm run typecheck` clean, `npm run check:colors` passed, static Playwright 10 passed, `canvas_validate` valid. The peer's axe test (e2e:api, Home) was NOT run.
- Risks: header, tab bar and heading use the old palette and a red bell dot, a departure from Floodlight that needs founder sign-off; no Squad "lineup not saved" dot.
- Rollback: republish the previous build (ecb2487 era) with `wrangler pages deploy`, or roll back in the Cloudflare Pages dashboard.
- Deployed (2027-01-01): web from ebf81ae published to boundary-web.pages.dev and the staging alias (check-dist-secrets ok, 15 files; served index.html matches the build). No DB or API change. Human check in the Tempo browser on the founder's club (look only): header (₹35.9 Cr, 250 coins, bell), the new tab bar and page titles showed on Home, Auction, Leagues and Club and navigation worked. Seen: `/v1/league-invites` and `/v1/friends` return 404 from the staging API (not part of this change; the API may be behind the web). Header purse reads "₹35.9 Cr" while Market reads "₹35.90 Cr" (cosmetic).

## Weekly scouting, scout-v2 (2027-01-01, branch feat/weekly-scouting, flag `scouting` OFF)
- Founder request: a weekly scout for a small fee. The manager picks role, home region, batting hand, bowling
  type (filtered by role) and ready-now or raw; the scout returns 3 players aged 17 to 20 with exact current
  skills and a potential range (the ceiling never leaves the server). Sign at most one, for 100 L. A trip costs
  20 Coins, burned through the ledger. Weeks start Monday, Asia/Kolkata, on the database clock.
- Founder rule amendment (2027-01-01, AskUserQuestion answer "Ad = 1 extra trip/week", owner may update rules):
  one verified rewarded video may unlock ONE extra scouting trip per week. It grants no money and no Coins,
  needs both `scouting` and `ads_rewarded` (both off), and is not a reroll of an existing trip: the earlier
  trip and its prospects stay as they were.
- Changed files: backend/alembic/versions/0051_scout_trips.py (new; numbered 0049 until merge, re-pointed after 0050); backend/app/domains/scouting/service.py;
  backend/app/domains/ads/rewards.py; backend/app/contracts/v1.py; backend/app/api/v1.py; backend/app/core/errors.py;
  backend/app/domains/wallet/history.py; backend/dev/economy_sim.py; backend/dev/e2e_seed.py (`--scouting`, local
  or test database only); backend/tests/api/test_scouting.py; backend/tests/unit/test_economy_sim.py;
  apps/boundary/src/api/scout.ts; apps/boundary/src/api/ads.ts; apps/boundary/src/screens/server/ScoutCard.tsx;
  apps/boundary/e2e-api/signed-in.spec.ts; packages/contracts/openapi.json; docs/economy-sim-report.md.
- Database guarantees: one trip per club, week and kind (unique); at most one signing per trip (partial unique
  index); an ad trip needs its own granted offer (unique, check). Fees and signings go through balanced ledger
  postings with business keys; requests are idempotent.
- Evidence (executed): ruff pass; mypy "no issues found in 102 source files"; full backend suite 632 passed,
  2 skipped; scouting + ads tests 38 passed; simulator unit tests 15 passed; web tsc pass, Floodlight colour check
  pass, lint 0 errors, unit 28 passed; e2e "scouting: choose what to look for ..." passed against a local API
  with the flag on in that local database only (send for 20 Coins, 3 Spinner prospects, sign one, the player
  appears in the squad, no horizontal scroll at 390 px, axe no serious or critical issues); full signed-in
  e2e suite 33 passed, 2 skipped (the two need a live match, which is never started).
- Not run: `npm run contract` (needs a configured service, printed "The service is not configured"); no
  staging migration and no deploy (the flag is off, nothing visible changes).
- Simulation gate: FAILED at the founder prices (see docs/economy-sim-report.md, "Weekly scouting, scout-v2").
  The flag must stay off until a re-tuned policy passes.
- Risks: migration 0049 points at 0045 because 0046 to 0048 are on other open branches; re-point
  down_revision to the latest head before merging. The old scout-v1 offer endpoints are removed (the flag was
  off, so no player used them); table scout_offers is kept read-only.
- Rollback: `alembic downgrade 0045` (drops scout_trips and scout_prospects, restores the ad_offers currency
  check) and revert the branch. With the flag off there is nothing to undo for players.
- Separate Scouting screen (founder request "i want a seprate scouting screen please with all navigations and
  stuffs sorted", 2027-01-01):
  - Route `/scout` (registry id `scout`, group Club), a tool screen without the tab bar: summary (weekly trip,
    Coins, week resets), "Where to look" (5 choices, Send scout for 20 Coins, the extra trip when unlocked),
    "This week's prospects" (sign one; a signed player shows "Signed" and "Open profile"), "How scouting works".
    Loading, flag-off ("Scouting is not open yet"), error with Try again, empty and squad-full states.
  - The Club tab card is now a single button to `/scout`, placed under Purse and Coins, with one status line
    (ready / prospects waiting / next trip in N days). Hidden while the flag is off.
  - Navigation: "Back to Club" on Scouting; the squad player profile's back button is now "Back" and returns to
    the screen it was opened from (squad, scouting, line-up), falling back to Home when opened directly (it used
    to always go to Squad). The success note now appears only after the list refreshes.
  - Changed files: apps/boundary/src/screens/server/Scout.tsx (new); ScoutCard.tsx; squad/Club.tsx;
    squad/index.ts; profile/Profile.tsx; src/registry.ts; e2e-api/signed-in.spec.ts.
  - Evidence (executed, local API, flag on in the local database only, fresh seeded club): e2e "scouting: open
    from the Club tab, choose what to look for, send for Coins, sign one, open his profile, back to Club" passed
    (profile Back returns to /scout, Back to Club returns to /club); new axe check "Scouting" passed; full
    signed-in e2e 34 passed, 2 skipped; tsc pass; Floodlight colour check pass (175 files); lint 0 errors
    (99 warnings, existing pattern); unit 28 passed. Backend unchanged in this step.
  - Risk: profile Back opened from a shared link goes Home instead of Squad. Rollback: revert these files.
- Scouting replaces "New talent" auctions (policy v2-scout-only; founder 2027-01-01: "new talent does not make
  sense in auction until and unless users sell scouted player", chosen option "Replace; released leave"):
  - While flag `scouting` is on: the market feeder lists no system lots and returns policy `v2-scout-only`;
    launch seeding (`seed_initial_lots`) adds none; lots already open run to their end; players left in the
    pool leave the game (status released, history reason `new_talent_off`); releasing a player sends him to
    released instead of the pool. With the flag off nothing changes (policy v1-0.45).
  - Changed files: backend/app/domains/market/feeder.py; backend/app/domains/players/release.py;
    backend/tests/api/test_scouting.py (2 new tests, written first and seen failing); backend/dev/economy_sim.py
    (4 scout_only scenarios); docs/economy-sim-report.md (section "Scouting replaces New talent").
  - Evidence (executed): full backend suite on a fresh database 634 passed, 2 skipped; ruff pass; mypy app
    "no issues found in 102 source files"; simulator unit tests 15 passed; `--launch` report: scout_only,
    scout_only_coins and scout_only_grant_coins PASS all four gates; the 50% signing sensitivity FAILS.
    One earlier run of the three related test files had test_release_rules fail once; two reruns of the same
    files and the full suite passed, cause not found (watch for flakiness).
  - Simulation gate: PASSES for this combined policy. Switching on still needs founder approval of the
    deploy (migration 0049 on staging with a backup first, backend and web deploy, then the flag).
  - Risks: thin affordability margin with Coin faucets (0.879 vs 0.85); Purse build-up and higher prices
    without the New talent sink; a small early player base means a thin auction.
  - Rollback: turn flag `scouting` off (the feeder resumes v1 on its next run; players already released stay
    released); or revert the commit.

### Restore drill and uptime monitor (2027-01-01)
- Staging restore drill PASS at 2027-01-01 16:49 UTC with the new `backend/dev/restore_drill_csv.py`. The local `pg_dump` is 16.2 and the staging server is Postgres 17.12, so `dev/backup_drill.py` (pg_dump based) cannot read it. The new drill copies every table of schema `public` to CSV inside one read-only REPEATABLE READ snapshot, creates a new local scratch database, runs `alembic upgrade` to the snapshot's revision, and loads the rows. It then checks that every table's row count equals the snapshot's and runs the same 7 ledger invariants as `backup_drill.py`, and finally drops the scratch database. Output: snapshot version 0045, 61 tables, 17,180 rows; restored version 0045, 61 tables, 17,180 rows; row-count mismatches none; unbalanced_transactions 0, transactions_with_under_two_entries 0, entries_crossing_currency 0, balances_not_equal_entries 0, negative_club_balances 0, currencies_not_conserved 0, escrow_not_matching_holds 0. The source is only read. Target-name and local-only guards are shared with `backup_drill.py`, and the drill only drops a database it created itself.
- What the drill does not prove: it is a logical restore (data plus migrations), not a restore of Supabase's own physical backup, and it does not measure RTO for a full platform restore.
- Free uptime monitor: `.github/workflows/uptime.yml` runs every 30 minutes on GitHub Actions (public repo, no cost) and can also be started by hand. It checks the staging API `/health/ready`, the worker heartbeat `/health/worker` and the web app, with six tries 30 s apart per check so a sleeping Render free instance can wake. On failure it opens one issue labelled `uptime` (or comments on the open one); on recovery it closes that issue. The requests are plain GETs with no credentials. URLs can be overridden with repo variables `UPTIME_API_URL` and `UPTIME_WEB_URL`.
- Rollback: delete `uptime.yml` (or disable the workflow in the Actions tab). The drill script is dev-only and never runs in the app.

## Opposition analysis, founder list section 12 (2027-01-01)

- Founder rule: an opponent's playing XI is never shared. The report, the fixture lobby and the Home next-match card never return or hint at their XI, bench, batting order, presets, captain or keeper, plans, toss choices or commands, and nothing is listed in line-up order or called a "likely XI".
- Built: migration 0046 `match_phase_splits` (down 0045, player form) (per finished match: batting club × phase 1–6 / 7–15 / 16–20 × bowler kind pace/spin, with balls, runs, wickets, boundaries, dots). It is written exactly once per fixture inside `record_result`'s transaction, from the ball events the engine already produces. No engine change, no seed and no line-up are read, and no future ball is simulated. `GET /v1/clubs/{id}/analysis` returns: overview, key batters and bowlers (scorecard figures and public profile fields only), batting depth, bowling variety, the three phases, batting v pace and v spin, recent results, head to head, and recommendations (policy `opp-advice-v1`, marked "thin evidence" under 3 matches). Web: new screen `opp?c=<club>`, opened from the fixture lobby, the Home next-match card ("Scout …") and a rival's club page. Home's next match gains `opponent_id` (optional in the client, so an older API still works).
- Evidence (executed in a clean worktree, fresh databases): new backend tests 6 passed, covering phase/kind tally and super over; splits reconcile with the scorecard and are written once; the report is byte-identical after the opponent reverses its XI and changes plans; banned keys absent; the lobby and desk carry none of the opponent's player ids. Full backend suite 585 passed, 2 skipped. ruff clean, mypy no issues (103 files), OpenAPI regenerated and `--check` ok. Web: tsc clean, lint 0 errors, colour check passed, unit 28 passed. Signed-in browser tests against a local API: the new opposition test (opened from a rival's club page, no line-up words, no horizontal scroll, axe no serious/critical), plus Home, Club history and Home axe, 4 passed. Visual check at 390px on a locally fast-forwarded 4-club season: all sections render with data, 0 page errors.
- After rebasing onto player form (0045) and renumbering to 0046, re-run on fresh databases: backend 623 passed, 2 skipped; ruff clean; mypy no issues (105 files); OpenAPI `--check` ok; web tsc clean, lint 0 errors, colour check passed, unit 28 passed.
- Live (human-decided) matches: a new test plays a live match to the end; nothing is written while it is live, the splits match the scorecard once it completes, and a later advance writes nothing more (opposition and live-match tests: 17 passed). No balancing evidence needed since the engine is unchanged.
- Risks: matches played before 0046 have no splits, so reports start thin. Renumbered to 0046 after player form took 0045.
- Rollback: `alembic downgrade 0045` (drops the table only); revert the PR. The web hides the Scout link when `opponent_id` is missing.
- Seen, not fixed: `POST /v1/dev/seasons/{id}/fast-forward` (dev only) returns 500 when one of the clubs already has a live fixture (the one-live-fixture guard).
- Deployed (2027-01-01): web from the merge of origin (opposition analysis, restore drill) plus the midnight navy background gradient (#030D16 / #07080D / #020B12 with 2% grain) published to boundary-web.pages.dev and the staging alias (served index.html matches the build; check-dist-secrets ok). Typecheck, colour check and static Playwright 10 passed. Human check in the Tempo browser on the founder's club (look only): Home, Squad and Leagues show the header, tab bar, page titles and the darker navy background; navigation worked. Still the Floodlight departure noted above (navy background gradient joins the header, tab bar and heading).
- Human check after deploy (2027-01-01, staging, look only, founder's club, 390px): a rival manager's club page shows "Opposition report"; the report renders every section (how to play them, key batters and bowlers marked "Not a prediction of who plays", by phase, pace/spin, depth, variety, squad shape "Their chosen XI stays private.", recent, head to head, privacy footer). 0 page errors, no horizontal scroll. Two problems found:
  - With no finished matches the advice read "Only 0 of their matches have phase data so far." Founder decision (2027-01-01): remove the "How to play them" suggestions entirely, as advice is not good for players. Removed from the API (`recommendations`, `OppAdvice`, `sample.advice_policy`, policy `opp-advice-v1`), the screen and the matrix; the report now gives facts only. The header already says when there are no finished matches yet.
  - The report returned 404 ("Club not found") for host clubs, which fill most leagues, so the Scout and club-page links to them were dead. Fixed (branch `fix/opposition-hosts`): the report accepts host clubs through `public_profile(..., include_hosts=True)`; unknown and closed clubs still 404. The host club's public page (s39) still 404s from the league table, as before this feature; left for a founder decision (show a minimal host page, or stop linking host rows).
  - Tests: new `test_host_clubs_can_be_scouted_but_keep_their_selection_private` (200, no banned keys, public page still 404) and the report tests assert `recommendations` is absent. Checks on a fresh database: backend 669 passed, 2 skipped; ruff clean; mypy no issues (111 files); OpenAPI regenerated, `--check` ok; web tsc clean, lint 0 errors, colour check passed, unit 38 passed. Needs an API redeploy on Render; the web must deploy after the API (old web expects `recommendations`). Rollback: revert the PR (no migration).

### Purse grant tuned: grant-v2 (2027-01-01)
- Founder decision: tune, then decide. New `python -m dev.economy_sim --tune` sweep (no ads, no scouting, no daily/shop; receive cap 600 L). 250 L per 28 days is the smallest grant that passes all four gates at worst seed in early launch, scale with hosts, scale, and collusion with the receive cap. Top-decile share under collusion is 0.240 against the 0.25 limit, a thin margin. Details and raw output: `docs/economy-sim-report.md` "Grant tuning".
- `app/domains/wallet/grants.py`: `POLICIES` keeps grant-v1 (100 L) for history and `POLICY` is now grant-v2 (250 L). Each claim already stores its policy version. No migration.
- Checks: backend 618 passed, 2 skipped (full suite, local Postgres); ruff clean; mypy strict no issues (102 files). New unit test pins grant-v2 and the sweep's no-ads setup.
- Staging: `receive_cap` is turned on now (value 600 L, unchanged). `purse_grant` is turned on only after the founder redeploys the API with this change, so no claim is paid under grant-v1. Production is untouched.
- Rollback: turn `purse_grant`/`receive_cap` off (claims already paid stay in the ledger as normal grants); revert the PR to go back to grant-v1.

## Support reports, screen 48 (2027-01-01)
Founder decision 2027-01-01: screen 48 is an in-app report stored on the server and read by staff in the staff console. No public email address. Branch `feat/support-reports` (local only, not pushed, not deployed).
- Backend: migration `0047_support_reports` (down_revision 0045; additive; one table `support_reports` with DB checks on category, message length 10 to 2000 and trimmed, open/resolved consistency, subject club not own club; two indexes). `POST /v1/support/reports` (Idempotency-Key required, receipt per principal and operation; caps 5 an hour and 20 a day counted from the reports under a per-account advisory lock, 429 RATE_LIMITED with `retry_after_s`; account and club come from the server; optional `fixture_id` must be one of the reporter's own matches and `subject_club_id` must exist and not be their own club). `GET /v1/support/reports/mine` returns only the caller's reports. Staff: `GET /staff/v1/support/reports` (open, oldest first, up to 100, plus open total) and `POST /staff/v1/support/reports/{id}/resolve` (idempotent), both behind staff_console, staff membership and MFA (404 otherwise) and written to `staff_audit`; a "not found" from the work itself is no longer audited as a denial. No email, auth subject or balance in any response; message bodies are never logged. Export includes the reports; account purge deletes them.
- Web: screen 48 (`ServerSupport`) with FAQ, category buttons (aria-pressed), message field with live counter and minimum hint, Send, success state with a reference, "Your reports" with Open/Resolved status, offline read-only copy (cache allow-list) and clear error text for 429, network and length. Staff console: "Support reports" section with Resolve. Zod schemas in `api/client.ts`.
- Files: backend/alembic/versions/0047_support_reports.py, backend/app/contracts/support.py, backend/app/domains/support/{__init__,service}.py, backend/app/api/support.py, backend/app/api/staff.py, backend/app/main.py, backend/app/domains/accounts/privacy.py, backend/tests/api/test_support_reports.py, packages/contracts/openapi.json, apps/boundary/src/api/{client,offline,staff}.ts, apps/boundary/src/app/staff/operations.tsx, apps/boundary/src/screens/server/account/{Support.tsx,index.ts}, apps/boundary/src/screens/extra/Club.tsx (FAQ exported), apps/boundary/unit/{offline,dto}.spec.ts, apps/boundary/scripts/contract-check.ts, apps/boundary/e2e-api/signed-in.spec.ts, docs/screen-matrix-status.md, docs/RELEASE_GATES.md, docs/status.md.
- Evidence (local, database `boundary_test_support`): tests written first (15 failed, 1 passed before the code); new tests cover validation, idempotent replay and key reuse, hourly and daily caps, isolation between two players, staff list and resolve, non-staff 404, audit rows, no body in logs, export and purge. Alembic downgrade to 0045 and upgrade to head verified. Full backend suite, ruff, mypy and web checks: see the commit report. The e2e-api Playwright test (send a report, see it Open) and its axe scan were NOT run locally; CI runs them.
- Risks: guests can report and anonymous accounts are cheap, so spam is bounded per account only; the staff `viewer` role can resolve (a write); message bodies are cached on the device for the offline view (cleared on sign-out); `navigator.onLine` is only a hint; the staff list shows the 100 oldest open reports; if another 0046 lands first, re-point `down_revision`.
- Rollback: `alembic downgrade 0045` drops the table; revert the commit. No flag and no other table changed.

## Guest inactivity release (2027-01-01)
- Founder decision (2027-01-01): warn, then release. Behind flag `guest_release` (default off); numbers in policy `guest-release-v1` (warn after 23 days, release after 30, activity written at most every 10 minutes, warning shown for 72 h after the visit that raised it, 20 releases per sweep). Replaces the "30-day guest cleanup is not built" note in "Guest mode and club identity" above. No account is deleted.
- Activity: the authenticator's single account statement now also writes `accounts.last_seen_at` on the database clock (never client time), at most once per account every 10 minutes, and records `is_guest` from the token (once an email is linked it stays false). A guest who returns after 23+ days away gets `guest_notice_at`; `/v1/me` then returns `guest_notice` (state `warning`, the release date 30 days from that visit: "Your guest club will be released on <date> unless you sign in or link an account."). Limitation: a guest who never comes back cannot be warned (no email or push channel for guests).
- Release (worker sweep `guest_release`, one transaction and one `sweep.item` per account, oldest first, bounded batch): skipped and retried later while the club has an open listing, a live bid or active reservation, a live fixture, a season in active/playoffs or any scheduled fixture, or is commissioner of a running league (the candidate query excludes these so they never starve the batch). Otherwise: seats in recruiting seasons are given up (`leagues.leave`), open trade offers are cancelled or declined through the trade domain (escrow released through the ledger, the other club is notified), and if any escrow is still held the whole release rolls back. Then every player goes back to the pool with a `release` history row (`release_squad`), pending league invites are declined, the club is detached (`account_id` null, `released_at`, `released_account_id`, normalized name freed, display name kept for histories), the account goes back to `onboarding`, and a `guest_releases` audit row is written. Ledger accounts, journal, fixtures, matches, standings and player histories stay. Released clubs are hidden from club search, public profiles, trade offers, tradable-player lists, friend requests and the market feeder quota; account purge also renames a released club.
- After release `/v1/me` returns `guest_notice` state `released` (club name and date) until a new club is made; the same name can be used again and the new club gets the normal welcome grants.
- Web: `GuestReleaseNotice` (Floodlight: raised panel, cobalt strip, cobalt text; no coral or amber) with `role="status"` and an aria-label, shown on Home with the existing `GuestCard` email link for `warning`, and on Create club for `released`. `Me` zod schema gains optional `guest_notice`.
- Migration 0048 (down 0045, additive): accounts `last_seen_at` (backfilled to now, so nothing is due for 30 days after the flag goes on), `is_guest`, `guest_notice_at`, partial index; clubs `released_at`, `released_account_id`, `account_id` nullable with a check that keeps the two states exclusive; table `guest_releases`; flag row.
- Files:
  - New: `backend/alembic/versions/0048_guest_release.py`, `backend/app/domains/accounts/guest_policy.py`, `backend/app/domains/accounts/guest_release.py`, `backend/tests/api/test_guest_release.py`, `apps/boundary/src/screens/server/GuestReleaseNotice.tsx`
  - Changed: `backend/app/security.py`, `backend/app/api/v1.py`, `backend/app/contracts/v1.py`, `backend/app/workers/runner.py`, `backend/app/domains/players/release.py`, `backend/app/domains/market/{trades,feeder}.py`, `backend/app/domains/friends/service.py`, `backend/app/domains/accounts/privacy.py`, `packages/contracts/openapi.json`, `apps/boundary/src/api/client.ts`, `apps/boundary/src/screens/server/{CreateClub.tsx,squad/Home.tsx}`, `docs/RELEASE_GATES.md`, `docs/status.md`
- Evidence (executed locally in a clean worktree, local test database only):
  - Tests written first: the new file failed at collection (module missing) before any code.
  - New tests: 10 passed (flag off does nothing; activity throttle and the linked flip; warning at 23 days and not at 22d23h; release at 30 days and not at 29d23h with players to the pool, a 200 lakh trade escrow returned, ledger sound and kept, audit row, hidden from search and profile; running-season skip then release after the season with matches kept; live-bid skip then release after settlement; idempotent sweep; linked never released; sign in after release and a new club with the same name; one failing release does not stop the next).
  - Full backend suite: `627 passed, 2 skipped, 3 warnings in 303.10s (0:05:03)`. `tests/unit/test_migration_chain.py` passed. ruff: all checks passed. mypy --strict app: no issues in 104 source files. Alembic downgrade to 0045 with released clubs present, then upgrade to head: ran; released clubs were re-attached to placeholder accounts.
  - Web: typecheck exit 0; lint 0 errors (97 existing warnings); colour check passed; unit 28 passed. Not seen in a browser (no deploy; the flag is off).
- Risks: an absent guest gets no warning before release. Friendships of a released club are kept (it may still show in a friend's list). Data export lists only the current club, not a released one. A released guest's old club keeps its name in histories next to any new club with the same name. Lock order (account, club, then trade/season) can deadlock with a concurrent trade cancel; `run_in_transaction` retries.
- Rollback: turn `guest_release` off (stops warnings and releases at once). Code: revert the commit. Schema: `alembic downgrade 0045` (released clubs are re-attached to placeholder accounts with status `deleted`; players already returned to the pool stay there).
- Phase gate: turning the flag on in staging or production needs founder approval and the human check.

## Pending items closed: grant-v2, support reports, guest release, age record (2027-01-01)

Founder answers 2027-01-01: "Tune, then decide" (money flags), "In-app report" (screen 48), "Warn, then release" (guests), plus the 13+ record from RELEASE_GATES decision 4.

- Merged:
  - PR #18: grant-v2 = 250 L per 28 days. It passes all launch gates in the tune sweep; collusion top-10 share is 0.240 against the 0.25 limit.
  - PR #19: support reports, migration 0047.
  - PR #21: guest release, migration 0048.
  - PR #22: age record, migration 0050.
  - Migration chain: 0045 → 0046 (b7, opposition analysis) → 0047 → 0048 → 0050. 0049 (scouting trips, PR #20) re-points when it merges.
- PR #21 was merged while its backend and e2e-api checks were still running (the watch returned early and there is no branch protection). All six checks then finished green on the same commit. Locally the full suite had passed (651 passed, 2 skipped).
- Staging DB: migrated 0046 → 0047 → 0048 → 0050. Before each step a read-only CSV snapshot was taken under `~/.cache/boundary-wt/backups/pre00NN-*`: 17,181, 17,181 and 17,183 rows. 0050 was applied before PR #22 merged, so new code never meets an old schema.
- Staging flags turned on: `purse_grant` (the API already runs grant-v2; no claims existed under v1) and `guest_release`. Every account got `last_seen_at = now` at migration, so no club can be released before about 31 Jan 2027. Already on: engine_v7, form_effects, pitch_reports, live_matches, receive_cap, friends, staff_console. Still off: daily reward, shop, scouting, ads, sponsors, purchases, vouchers.
- Staging API: it served the PR #21 code (guest_notice in `/v1/me`, support routes) but had not picked up PR #22 about 15 minutes after the merge, so `/v1/me/age-confirmation` is not live yet. Until the next manual Render redeploy, the web never shows the age gate (the field is missing, so it does not block).
- Web published from d8c23c7 to both Pages branches (production alias and `staging`). The secret scan passed.
- Human check in the Tempo browser, signed in as RR, 390 px:
  - Club → Settings → "Support and reports" opens screen 48 with the FAQ, categories, counter and limits text.
  - A 9-character message shows "1 more character needed" with Send disabled.
  - One labelled test report was sent: "Report sent", reference 0FCDE376, listed as "Open, waiting for staff". The row exists on staging.
  - Home loads; no guest notice (expected for an active account). Wallet shows "Cycle grant: Claim ₹2.50 Cr" (not claimed, to leave the club's purse alone).
  - `/staff/operations` shows "Page not found" for this non-staff account, as designed.
  - Not checked: the age gate (needs the API redeploy), the guest warning (needs 23 days away), the pitch report (RR has no fixtures yet).
- Open points:
  - `staff_members` is empty on staging, so nobody can read or resolve reports until the founder grants a staff member (CLI, audited, MFA).
  - Small visual nits: the Claim button is white rather than cobalt, and the "Sent" badge uses a person icon.
- Risks: the thin collusion margin for grant-v2; report spam is capped per account only; the staff viewer role can resolve; the restore drill is logical, not a Supabase physical restore.
- Rollback:
  - Flags: turn `purse_grant` or `guest_release` off in `feature_flags`.
  - Code: revert the merge commits.
  - Schema: `alembic downgrade 0048 / 0047 / 0046` in order.
  - Data: restore from the pre-migration snapshots if needed.

## Update 2027-01-01 (competitive, not easy; branch feat/competitive-no-answers)
- Founder decision 2027-01-01: "we want to make game competitive not easy". Research picked the places where the game answered decisions for the manager; those were removed, descriptive facts were kept (see SCREEN_MATRIX addendum of the same date).
- Removed (API + web): line-up "In form, not in your XI" swap hint card (form arrows stay); recommended XI with Balanced/Spin/Pace variants and one-tap apply; form pick/drop advice; `better_unpicked` weakness; training "Suggested this week"; auction intel `signals` (engine scoring formulas) and risks `above_range`, `buy_now_high`, `role_covered`; Home "Suggestions, optional"; prescriptive pitch effects and `recommended_variant`. "Fair value" relabelled "Recent sales (median)".
- Deliberately kept: "Fits my squad" market filter (compares role counts with the public typical XI that squad analysis already shows; saved searches depend on it) and exact potential in the market (changing what is visible is a game-design proposal, not part of this change).
- Changed files: backend/app/domains/squad/{analysis,__init__}.py, backend/app/api/squad.py, backend/app/contracts/{squad,v1}.py, backend/app/domains/players/{training,development}.py, backend/app/domains/market/insight.py, backend/app/domains/home/desk.py, backend/app/domains/match/conditions.py, tests (squad_management, player_form, training_development, market_insight, home_desk, golden/pitch_conditions), packages/contracts/openapi.json, apps/boundary src/api/{squad,desk,intel,squadExtra,client}.ts, screens squad/{Analysis,Home,Lineup}, home/Desk, market/{Intel,PlayerHistory}, profile/Training, league/PitchReport, e2e-api/signed-in.spec.ts, docs.
- No migration, no engine change (V3 weights untouched), no economy change.
- Compatibility: the new web ignores extra fields from the old API (zod non-strict); the old web requires `recommendations` (Home) and `recommended` (squad analysis), so it would fail against the new API. Deploy the web first, then the API. Render API redeploy is manual (founder).
- Rollback: revert the merge commit and redeploy web and API.
- Risk: fewer hints make onboarding harder for new managers; Squad analysis weaknesses and bench cover remain as the factual guide.

## UI nits, staff viewer grant (2027-01-02)

- PR #26 (merged 7906233): wallet grant Claim button is now the cobalt primary (`btn p`); the support "Sent" confirmation uses a new `check` icon instead of the person icon. Local: typecheck 0, lint 0 errors, colour check passed, 38 unit passed. CI: 12 of 12 checks passed.
- Web 7906233 published to both Pages branches (cb2d9023, staging alias); secret scan ok.
- Human check on https://boundary-web.pages.dev as RR: wallet Claim button renders rgb(61,99,245) with white text; support report 05B832C5 sent, Sent state shows the check icon; both test reports (0FCDE376, 05B832C5) are open for staff to resolve.
- Staging: RR's account granted staff role `viewer` through `app.domains.staff.admin grant` with a reason (audited; staff_members = 1). Opening the console still needs MFA (aal2) on that account.
- Still blocked: age confirmation route is not on the staging API (openapi has no `age-confirmation`) until the founder redeploys Render; pitch report re-check needs a scheduled fixture on staging; lawyer review and the paid worker decision stay with the founder.
- Rollback: revert PR #26; revoke with `python -m app.domains.staff.admin revoke <account-uuid> --reason "..."`.

## Update 2027-01-02 (Impact Player rule: screens match engine v3; v4 proposal)
- Researched the IPL Impact Player rule. Engine v3 already has: 5 nominees outside the XI, one optional swap per side, the player taken out can't return, only 11 bat, a full 4-over quota for the Impact Player.
- Fixed (web only, no engine change): the s34 page said "Impact is not in this engine version"; it now states the v3 rule. The live decision shows the rule in one line. The match plan explains Manual and Auto exactly. Mock S34 said the keeper can never leave (v3 allows it when another keeper stays) and "Use Impact from over 16".
- Proposed for engine v4 (founder approval needed; version bump, golden/regression tests, balancing evidence): choose XI and nominees after the toss (two saved team sheets, bat-first and field-first); drop the keeper and 5-bowler condition on the swap with a designated stand-in keeper; optionally allow the swap at the fall of a wicket. See docs/SCREEN_MATRIX.md addendum 2027-01-02.
- Rollback: revert the PR; no data or API change.

## Feature flags: friends, staff_console on; bowling_plans kept off after balance check (2027-01-01)

- Founder asked for friends, staff_console and bowling_plans to be handled ("you take care of this"); bowling plans was to be balance-checked first.
- Staging flags turned on: `friends`, `staff_console` (no code deploy; the deployed API already serves both). `staff_members` is empty, so the staff API still answers 404 to everyone; it also needs an aal2 (MFA) token and has no web screen yet.
- `bowling_plans` kept OFF. Balance check `python -m dev.bowling_plan_balance --matches 4000` (engine v7, paired seeds, home side with plan vs the engine choosing):
  - best at death: home win 50.7% -> 47.0% (-3.6 pp +/- 1.0)
  - spin first: 50.7% -> 47.0% (-3.7 pp +/- 1.0)
  - pace only: 50.7% -> 49.4% (-1.3 pp +/- 0.9)
  - weakest everywhere: 50.7% -> 43.7% (-7.0 pp +/- 1.1) FAIL (gate |shift| <= 5 pp)
  - Reading: no plan gives an advantage (no exploit), but every plan tested makes the side slightly worse than the engine's own choices, so a manager who uses the feature in good faith loses matches. Not turned on; needs a design decision (e.g. warn in the screen, or only apply the plan among the engine's top choices) and a new balance run.
- Changed files: `backend/tests/golden/test_bowling_plan.py` (adds engine v7; it is the live engine), new `backend/dev/bowling_plan_balance.py`, `docs/status.md`.
- Evidence (executed): golden bowling-plan tests with v7: 16 passed. `test_friends`, `test_league_invites`, `test_staff_console`, `test_squad_management`, golden bowling plan on a fresh local DB: 42 passed. ruff and mypy clean on the new script. Local browser check with both flags on (friend request sent, "Waiting" shown, unknown club answered "No club with that name."; Bowlers by phase shows "Used in matches"; no page errors). Human check on boundary-web.pages.dev: Friends box shows on the Club screen of the real club (looked only, nothing pressed).
- Risks: friends lets managers find clubs by exact name and compare totals (aggregate only, rule d). Receive cap stays on against purse passing between friends.
- Rollback: set `friends` / `staff_console` back to false in `feature_flags`.

## Bowling plans, option 1: plan picks only between the engine's own top two (2027-01-02)

- Founder chose option 1 ("option 1 for bowling plans"): the plan only chooses among the bowlers the engine already rates as good choices.
- Rule: each over the plan may only use the engine's own first or second choice (its own scoring, same intent), in the manager's list order; otherwise the engine chooses. Versioned as `bowl_plan_rule = "engine_top2"`, written into the origin plan by `plan_for_engine` only while `bowling_plans` is on. Origins without it keep the first rule (none were ever stored; the flag was never on). No randomness is drawn; the engine is untouched.
- Balance check `python -m dev.bowling_plan_balance --matches 4000` (engine v7, rule engine_top2), gate |shift| <= 5 pp:
  - best at death: 50.7% -> 49.8% (-0.9 pp +/- 0.9) PASS
  - spin first: 50.7% -> 49.9% (-0.8 pp +/- 0.9) PASS
  - pace only: 50.7% -> 50.2% (-0.5 pp +/- 0.8) PASS
  - weakest everywhere: 50.7% -> 46.1% (-4.5 pp +/- 1.0) PASS
  - GATE PASS. Sensible plans are now close to neutral; a deliberately bad plan still costs a little; no plan gives an advantage.
- Changed files: `backend/app/domains/match/policy.py` (TOP_TWO, `engine_top_two`), `backend/app/domains/clubs/tactics.py` (stores the rule), `backend/dev/bowling_plan_balance.py` (`--rule`), `backend/tests/golden/test_bowling_plan.py` (top-two tests for v3-v7), `backend/tests/api/test_squad_management.py`, `apps/boundary/src/screens/server/squad/BowlPlan.tsx` (wording: the plan chooses between the engine's two best options), `docs/status.md`.
- Evidence (executed): golden bowling-plan tests 32 passed; `test_squad_management`, `test_inbox_tactics_aging`, `test_opposition` on a fresh local DB 22 passed; ruff clean, mypy no issues (112 files); web tsc exit 0; colour check passed.
- Risks: the plan now changes less than managers might expect; the screen says so. Close to the gate for a deliberately weak plan (-4.5 pp).
- Rollback: set `bowling_plans` to false (matches already started keep their stored rule and replay unchanged).

## Go-live on staging: scouting and bowling plans (2027-01-02)

Founder approval: "option 1 for bowling plans" and "scouting you test and make it live".

- Backup before migrating: CSV snapshot in `~/boundary-backups/staging-before-scouting-2027-01-01/` (local only, chmod 700). Restore drill (`dev.restore_drill_csv`, migrations at 0050): 64 tables, 17206 rows restored with matching counts, 7 ledger invariants pass, DRILL PASS.
- PR #20 (weekly scouting) merged; staging migrated 0050 -> 0051 (`alembic current`: 0051 head). PR #24 (bowling plans, top-two rule) merged; CI on the design branch at 305a700: success.
- API: founder ran the Render manual deploy; openapi lists `/v1/scout`, `/v1/scout/trips`, `/v1/scout/prospects/{prospect_id}/sign`; unauthenticated `GET /v1/scout` returns 401.
- Web: built with `expo export --clear`, deployed to Cloudflare Pages (production alias and staging alias); both serve `entry-f12b2912c8d2c09d25fdfad1bf5e4370.js`; secret scan 0 hits.
- Flags turned on: `scouting`, `bowling_plans`.
- Human check (look only, real club, nothing pressed): `/scout` loads (weekly trip ready, 20 Coins cost, filters, empty prospects, help), 0 page errors; `/club` shows the Scouting card and the new achievement; `/bowlplan` shows the new "two best options" notice; 0 page errors on each.
- Market: 100 open "New talent" lots remain. Read-only query: all were created in one seed on 2026-12-31 15:23 UTC, before scouting went live, and all close on 2027-01-07 15:23 UTC. None were created after; the feeder returns policy `v2-scout-only` while scouting is on, so no new ones are made. They settle normally.
- Known gap: the Scouting screen has no bottom tab bar (reached from Club; Back works).
- Risks: scouting is a new Coins sink (simulation report in PR #20); the bowling plan balance check is aggregate only (4000 paired matches, all plans within 5 pp).
- Rollback: turn `scouting` and/or `bowling_plans` off (no deploy needed). Downgrade 0051 only if the tables themselves must go, after a fresh backup.

## Fixes: Scouting tab bar, staff console second sign-in step (2027-01-02)

Founder: "fix all" (the two open items from the scouting go-live check).

- Scouting screen (`/scout`) now shows the bottom tab bar with Club active, like the other Club screens.
- Staff console second step (TOTP, Supabase Auth MFA, on by default in every Supabase project per its docs): new `GET /staff/v1/access` answers staff members only (flag on and a `staff_members` row) with `{role, second_step_done}`; everyone else gets the same 404 as before and the attempt is audited as `denied`; each answer is audited as `access`. It returns no data. `/overview` and the support report routes still need aal2 on every call.
- `/staff/operations` asks the server first: not staff -> the ordinary not-found page; staff without the second step -> "Second sign-in step" (first time: link an authenticator app by QR code or typed key, then the 6-digit code; later: only the code); then the console. An unfinished earlier setup is removed before a new one. The app stores and logs no secret or code.
- Changed files: backend/app/api/staff.py, backend/app/domains/staff/service.py, backend/tests/api/test_staff_console.py, packages/contracts/openapi.json, apps/boundary/src/app/staff/operations.tsx, apps/boundary/src/api/staff.ts, apps/boundary/src/auth.ts, apps/boundary/src/screens/server/Scout.tsx, docs/status.md.
- Evidence (executed): test_staff_console + test_support_reports on a fresh local PostgreSQL 16: 21 passed (new test: not-member 404, flag-off 404, unauthenticated 401, staff at aal1 gets second_step_done false and still 404 on overview, aal2 gets true, audit rows). ruff, mypy clean; web tsc, eslint and colour check clean; OpenAPI regenerated and drift check passes.
- Not tested locally: linking a real authenticator app (needs the real sign-in service and the founder's phone). That is the human check after deploy.
- Risks: a staff member can see that the console exists before the second step (non-staff cannot). Losing the phone locks the staff member out until the factor is removed in the Supabase dashboard.
- Rollback: revert this PR; or turn `staff_console` off.

## Notifications: standalone screen, new events, preferences (2027-01-02, not deployed)

Founder: "build the complete feature frontend and backend both"; the Notifications screen is separate from the Club screen (the Club Activity log stays as it is).

- Backend (migration 0059, renumbered from 0053 at the merges with the base; policy notify-v1): `notification_prefs` table and `fixtures.reminder_sent_at`. `GET/PUT /v1/inbox/preferences`. Inbox items now carry `group` (needs_you or news) and `category`. New events: `match.result` (both clubs, outcome only, no scores), `fixture.reminder` (opt-in, about an hour before kick-off, once per fixture via the marker and `skip locked`), `support.resolved` (first resolve only). Whitelisted fields added: fixture_id, result, starts_at, reward_lakh. Correction to my earlier note: every auction kind and `season.started` were already emitted; I had missed the dynamic ones.
- Web: new route `notifications` (bell opens it; Activity stays under Club as the raw log). Sections Needs you / Club news / Earlier, repeats collapsed, deep links, Mark all read, five preference switches, offline and error states. Canvas board "Notifications" added (offline sample data).
- Not built, by design: training availability (no training events exist yet), reschedule notices (no reschedule feature), quiet hours and push or email (nothing delivers outside the app), security sign-in alerts.
- Evidence (executed): backend `ruff` and `mypy` clean; `openapi.json` regenerated and `--check` passes; web `typecheck` and `check:colors` (184 files) pass; unit tests 45 passed (5 new); canvas_validate valid; canvas screenshot checked. Static Playwright: 9 passed, 1 failed (`demo sign-in reaches club setup`: its locator picks the age checkbox as the first input; the screen is not part of this change, not yet confirmed as pre-existing).
- Executed (local PostgreSQL 16.2 via pgserver, scratch DB): `tests/api/test_notifications.py` 4 passed (the reminder test first failed on the 30-minute slot constraint in the test setup; fixed with `date_bin`). Full backend suite: `714 passed, 2 skipped` and 1 failure, `tests/race/test_jobs.py::test_outbox_sequence_atomic_and_at_least_once`; it passed 3 of 3 when re-run alone (8 passed each) and touches only outbox dispatch, so it looks timing-sensitive under the full run, but this is not proven unrelated. Alembic (then numbered 0052) downgrade and upgrade: ran.
- Web: `demo sign-in reaches club setup` was failing because the age checkbox added in 70357a1 became the first visible input; the test now targets the `6-digit code` field. Playwright 10 passed, unit 45 passed, tsc clean. CI should still confirm the outbox test. Not deployed.
- Risks: `match.result` adds two outbox rows per fixture. The reminder sweep adds one more worker query. Nothing is deployed.
- Rollback: revert the PR; downgrade 0053 drops the preferences table and the marker column.
## Overseas players rule `overseas-v1` and auction countdown (2027-01-02)

- Founder asks: "implement rule like ipl that in squad and playing 11 set the number of forgien and national players based on what country they choose" and "for auction players i want like counter of deadline". Answers: IPL limits (4 overseas in the XI, 8 in the squad), any ISO 3166-1 country, existing players get random nationalities, the auction pool follows the countries clubs chose.
- Rule: a club picks its home country once (at creation, or once later for older clubs; it cannot be changed). A player is overseas when their nationality differs from the club's country. Versioned policy `overseas-v1` (`backend/app/domains/squad/overseas.py`): XI cap 4, squad cap 8. Enforced on the server in the line-up check, in auction bids and settlement, in trades, in the match origin (stored with the policy version, so replays are unchanged) and for the Impact Player swap (an overseas sub is refused when the XI already has 4). Clubs without a country have no overseas rule. Errors are 409 `OVERSEAS_LIMIT`.
- Migration `0052_overseas_players`: `clubs.country` and `players.nationality` (two-letter codes, check constraint), both set once by trigger; unowned players backfilled from a frozen mix. Down-migration drops both columns.
- API: `GET /v1/countries`, `PUT /v1/club/country` (idempotent), `country` on club create and `ClubOut`, `nationality` on player DTOs, `overseas` block in squad analysis.
- Web: country picker on Create club (required unless the API is older), "Choose your home country" card on Squad and Line-up for older clubs, "OS" mark and counts on the Line-up, overseas section in Analysis, nationality on auction rows and the bid screen, "Overseas limit" in the Impact rules page. All hidden while the API has no country list.
- Countdown: auction rows and the bid screen now tick every second at every length ("2d 04:12:09", "4:12:09", "12:09"), the bid screen shows an "Ends today 3:45 pm" line and a progress bar from listing to close (coral only in the final minute). Screen readers still hear plain words. The close time comes from the server; the clock only shows it.
- Balance (engine v7, 1,500 paired seeds, scratch script, home win rate): baseline 49.2%; rule on with 2 overseas in the XI 49.2%; 4 overseas and every Impact nominee overseas (auto swap blocked) 52.5%. Reading: the rule gives no advantage; being blocked from the automatic Impact swap does not hurt. Separate finding: the engine v7 automatic Impact swap itself seems to cost about 3 pp; to look at with the pending v4 Impact decision.
- Evidence (executed on the branch): backend full suite on a fresh local DB 802 passed, 2 skipped, 0 failed (5 min 33 s), ruff clean, mypy no issues (113 files), OpenAPI check exit 0; web tsc exit 0, 43 unit tests passed, expo lint 0 errors, colour check passed.
- Note: the first working copy was lost when the session scratch folder was cleared; it was rebuilt by replaying the recorded edits and every check above was re-run on the rebuilt copy.
- Risks: home cities are still an Indian list while countries are global (follow-up); player names are not yet regional (follow-up); nothing appears until the founder redeploys the Render API and runs migration 0052.
- Rollback: `alembic downgrade 0051` removes the columns; the web keeps working against an older API (country UI hides on 404, countdown needs no API change).

## Content moderation (2027-01-02)

Founder: "do it please" (content moderation: filter offensive names, report users and leagues, admin rename/remove, suspension after repeated violations, image moderation if uploads exist). Decisions in docs/ADR/0010-content-moderation.md.

- Name filter: stretched letters, separators and more terms (see ADR); whole-word matching for short words so "Dickens Royals" and "Peacocks XI" pass.
- Reports: "Report this club" on a club profile, "Report league" on Discover, new category "An offensive club or league name", prefilled on the support screen. Private leagues can be reported only by members.
- Staff console (`/staff/operations`, flag `moderation`, default off, `moderator` role): search clubs or leagues, rename to a neutral name, remove a league from the public list, suspend (3 strikes in 90 days or severe) and unsuspend, each with a required reason, idempotency key, append-only record and owner inbox notice. "Moderate" on a report links the action and resolves the report.
- Owner: after a moderator rename, Home shows "Choose a new club name" once. A suspended account sees a plain explanation instead of "Account is not active."
- Image moderation: not needed. There are no uploads (crest, kit and avatar are presets).
- Migration 0053 (additive). Changed files: backend/alembic/versions/0053_moderation.py, backend/app/{api/staff.py, api/support.py, api/v1.py, contracts/moderation.py, contracts/support.py, contracts/v1.py, core/moderation.py, domains/moderation/*, domains/clubs/inbox.py, domains/clubs/service.py, domains/staff/admin.py, domains/support/service.py}, backend/tests/api/test_moderation.py, packages/contracts/openapi.json, apps/boundary/src/{api/client.ts, api/friendly.ts, api/staff.ts, app/staff/operations.tsx, screens/server/RenameNotice.tsx, screens/server/ClubHistory.tsx, screens/server/account/Support.tsx, screens/server/league/League.tsx, screens/server/squad/Home.tsx}, apps/boundary/unit/{client,dto}.spec.ts, docs/ADR/0010-content-moderation.md, docs/status.md.
- Evidence (executed, local PostgreSQL 16): test_moderation 29 passed (written first, failed before the code; a CI run found that "7175" in a random digit name read as a blocked word, fixed with a regression test and 300,000 random digit names all accepted); full backend suite (merged with the overseas rule) 835 passed, 2 skipped; migration 0053 upgrade, downgrade to 0052 and upgrade again clean; ruff and mypy clean; OpenAPI regenerated, drift check passes; web tsc clean, eslint 0 errors, colour check passed, unit tests 47 passed.
- Risks: see ADR 0010 (old names kept in the moderation record after a purge, needs lawyer review; suspended clubs keep playing fixtures; filter false positives; no appeal screen).
- Rollback: turn `moderation` off, or revert this PR and downgrade 0053.

## Deploy to staging: content moderation, live match check (2027-01-02)

- Render stays on the free plan (founder, 2027-01-02). The API on Render is still the older build: moderation routes, the overseas routes and the tzdata fix need the founder's manual Render redeploy.
- Live match check: the RR Quick League round-1 fixture was moved forward and played on staging on 1 Jan (won v Warangal Kestrels 181/7 to 178/6); the age route and pitch report checked live; PR #30 merged and the web republished.
- Database: backup before migrating in `~/.cache/boundary-wt/backups/pre-0053-20270102-1040` (at 0051, 66 tables, 17,416 rows). `alembic upgrade head` took staging 0051 -> 0053; this also applied the overseas migration 0052 from PR #33 (additive; backfilled nationality on 100 unowned players). Flag `moderation` stays off; `moderation_actions` is empty.
- Web publish incident: the first publish of ce8ce75 (deployment 47eb511f) was built from a worktree whose `node_modules` was a symlink to the main checkout. Metro followed the symlink and bundled the main checkout's `src` (another branch's unmerged work) instead of the merged tree. It was live on the staging web for under an hour; no data change. Found during the human check ("Report league" missing; bundle had no `offensive_name`). Fixed by building from a clean detached worktree at ce8ce75 with its own `npm ci` (deployment edc90f4e; entry `entry-f3e906cddd5de4b92ce49d16891ce6d6.js`; secret scan ok). Rule from now on: publish only from a clean worktree with a real `node_modules`, and grep `dist` for a string from the change before deploying.
- Human check (https://boundary-web.pages.dev, club RR, nothing submitted because the older API would refuse the new category): Home loads (country prompt, next fixture, last result). Discover shows "Report league" on every season card (screen reader label "Report Jamshedpur Open League to the Boundary team"); tapping it opens Support with "About league Jamshedpur Open League" and "An offensive club or league name" selected. A player club profile (Harbour Hawks) shows "Report this club", which opens Support with "About club Harbour Hawks" and the same category. Own club history has no report button. `/staff/operations` shows the ordinary not-found page for a non-staff account.
- Found, not caused by this change: History links to host-club opponents, whose public profile returns 404 by design, so the player lands on "Club not found. Try again". Follow-up: do not link host clubs there, or open their opposition report instead.
- Founder actions: redeploy the Render API; grant a moderator (`python -m app.domains.staff.admin grant <account> --reason "..." --role moderator`); turn `moderation` on when ready; lawyer review of keeping old names in the moderation record.
- Rollback: web: redeploy the previous Pages deployment; database: `alembic downgrade 0051` after a fresh backup (drops moderation and overseas additions).

## Tactical playbooks `playbook-v1`, flag `playbooks` off (2027-01-02)

- Founder ask: "now do this" with the spec "15. Tactical Playbooks (P0)".
- Built:
  - up to 10 playbooks per club, each with up to 12 rules in priority order (first match wins);
  - create, edit, duplicate, delete and make default;
  - scope of every match, one league or one opponent. At kick-off: opponent, else league, else default.
- The chosen playbook is copied into the match origin at kick-off, so edits never touch a started match and replays use the stored copy.
- Situations: powerplay, early wickets, partnership, required rate, lower order, weak against spin, scoring fast, death-overs reserve, Impact (batting and bowling).
- A live choice for an over always wins. Rules are validated on save. At play time, bowler picks respect the over limit and the no-consecutive rule, and Impact respects the Impact rules and `overseas-v1`.
- Action history is per fixture and own side only (404 for others). Opponent tactics are never exposed or logged.
- Data export includes playbooks. Account purge deletes them and renames past actions to "Playbook".
- Migration `0054_playbooks` (renumbered after moderation took 0053): tables `club_playbooks` and `match_playbook_actions`, plus flag `playbooks` (off).
- API:
  - `GET/POST /v1/club/playbooks`;
  - `PUT/DELETE /v1/club/playbooks/{id}`;
  - `POST …/{id}/duplicate` and `…/{id}/default`;
  - `GET /v1/fixtures/{id}/playbook`;
  - `my_playbook` on the live view.
- Web:
  - Squad > Playbooks list and editor;
  - a link from Match plan;
  - a "Your playbook" card on live;
  - a "Playbook actions" panel on the result.
  - SCREEN_MATRIX addendum added.
- Balance check (engine v7, paired seeds, gate |shift| ≤ 5 pp):
  - The first menu failed: "cautious" came out at −14.0 pp. Isolation tests (n=400) traced it to powerplay "balanced" (−10.2 pp), because v7's adaptive default already attacks in the powerplay, and to early "safe" at 2 wickets (−6.0 pp).
  - So that no option is a trap, the menu was restricted:
    - powerplay and partnership offer attack only;
    - early wickets needs 3 or 4;
    - lower order needs 7 or 8.
  - Rerun, n=2000, base 49.6%: all out attack −1.2, cautious −4.2 (±1.2), spin squeeze −0.1, containment +0.5, sensible −2.0, early impact −3.7, aggressive bowling −3.9. **GATE PASS.** No sample gains an advantage.
- Evidence (executed on the branch merged with the base):
  - backend full suite on a fresh DB after merging moderation (#36): 879 passed, 2 skipped, 0 failed (6 min 22 s);
  - ruff clean; mypy: no issues in 115 files; OpenAPI check exit 0;
  - web: tsc exit 0, 47 unit tests passed, expo lint 0 errors, colour check passed.
  - Local browser check (local API and web): created a playbook (became the default), duplicated it, no console errors. The live and result panels were not seen in the browser; they are covered by API tests.
  - Follow-up (branch `feat/playbooks-e2e`): two API tests for kick-off selection (opponent over league over default, and default alone); playbook and golden tests 42 passed. New dev-only seed option `dev.e2e_seed --live --playbook` (turns the flag on in that local database only). Local browser check of a real live match: the live "Your playbook" card listed rule 2 firing in overs 4, 7 and 8; after the match the result "Playbook actions" panel listed every action with rule, over and bowler. No console errors.
  - Copy fix: the first matching rule decides each choice (batting approach, bowling approach, bowler, Impact) separately, so one over can show two actions. The editor now says so.
- Risks:
  - "cautious" at −4.2 pp sits near the gate;
  - the Impact rules (−3.7) inherit the v7 automatic-swap cost noted under overseas;
  - nothing appears on staging until migrations 0053 and 0054 run and Render is redeployed.
- Rollback: flag `playbooks` off, then `alembic downgrade 0053`.

## Invalid ad traffic prevention (2027-01-02)

Founder: "do it" (invalid ad traffic prevention: daily rewarded ad limits, duplicate reward prevention, bot detection, suspicious activity monitoring, reward Coins only after eligible ad completion, test ads during development, never click our own live ads). Decisions in docs/ADR/0011-ad-integrity.md. Flag `ads_rewarded` stays off.

- Eligible completion only: a callback sooner than 10 s after the offer voids it and pays nothing; a club needs an account at least 24 hours old and one played match before any offer; the reward card says why ("Play your first match to unlock bonus videos.").
- Limits and duplicates: ads-v1 caps, gap and one-grant rules kept; reused offers, reused network transactions and over-cap callbacks are now recorded.
- Bot and farm signals: network stored only as a keyed hash (IPv4 address or IPv6 /64), cleared after 30 days; one network can feed at most 8 other clubs or 40 rewards a day. Platform-wide daily ceilings (Purse 50,000, Coins 20,000) pause videos.
- Monitoring: append-only `ad_risk_events` (90 days, worker sweep `ad_retention`); staff console "Ad rewards" section (totals vs ceilings, risk counts, busiest networks as short hashes, top clubs, recent events); moderators can block or unblock an account from earning (recorded in `moderation_actions`).
- Test ads: `mode` is "live" only in production with `ADS_MODE=live`; production in test mode refuses offers; staff cannot earn from live ads; providers must load test units unless `mode` is "live".
- Migration 0055 (additive). Changed files: backend/alembic/versions/0055_ad_integrity.py, backend/app/{api/staff.py, api/v1.py, config.py, contracts/moderation.py, domains/ads/integrity.py, domains/ads/rewards.py, domains/moderation/service.py, workers/runner.py}, backend/tests/api/{test_ad_integrity.py, test_ads.py, test_scouting.py}, packages/contracts/openapi.json, apps/boundary/src/{ads/provider.ts, api/ads.ts, api/staff.ts, app/staff/operations.tsx, screens/server/ads/RewardCard.tsx}, apps/boundary/unit/ads.spec.ts, docs/ADR/0011-ad-integrity.md, docs/status.md.
- Evidence (executed, local PostgreSQL 16): test_ad_integrity 17 passed (written first; failed at collection before the code); full backend suite rebased on playbooks (PR #38) 896 passed, 2 skipped; migration renumbered 0055 after PR #38 took 0054; migration 0055 upgrade, downgrade to 0054 and upgrade again clean; ruff and mypy clean; OpenAPI regenerated, drift check passes; web tsc clean, eslint 0 errors, colour check passed, unit tests 50 passed.
- Not verifiable on the deployed web: the reward card renders only when an ad provider is registered, and none is yet.
- Risks: numbers not simulated (flag stays off); network signals are weak against residential proxies; trusted proxy hops must match the host; first bonus video delayed for new players.
- Rollback: turn `ads_rewarded` off, or revert this PR and downgrade 0054 (to undo 0055; handle `ads_block` rows first).

## Deploy to staging: invalid ad traffic prevention (2027-01-02)

- PR #40 merged as 272c4ea (rebased on #38; migration renumbered 0055). CI green (backend, e2e, e2e-api, web, mobile, reference).
- Database: read-only backup in `~/.cache/boundary-wt/backups/pre-0055-20270102-1131` (at 0053, 67 tables, 17,421 rows). `alembic upgrade head` took staging 0053 -> 0055 (also the merged playbooks migration 0054). Verified read-only: new ad_offers columns, `accounts.ads_blocked` all false (253 accounts), `ad_risk_events` empty with its append-only trigger, flags `ads_rewarded`, `moderation`, `playbooks` all off.
- Web: built from a clean detached worktree at 272c4ea with its own `npm ci` (real node_modules), secret scan ok, `dist` contains "Ad rewards" and `ineligible_message`; Pages deployment 2ff7b2c0.
- Human check (https://boundary-web.pages.dev, club RR): the browser loaded the new entry bundle. Home loads (country prompt, next fixture). Wallet shows balances, transactions and the cycle grant, with no bonus video card (flag off, no ad provider). Earn Coins shows the explanation and no video card. `/staff/operations` shows the ordinary not-found page for a non-staff account. The locked reward card message cannot be seen on the deployed web until an ad provider exists; it is covered by unit and type checks only.
- Founder actions: redeploy the Render API (the older build has no integrity rules); set `ADS_TRUSTED_PROXY_HOPS` (Render: 1) and keep `ADS_MODE=test`; approve the economy simulation before `ads_rewarded` goes on.
- Rollback: web: redeploy the previous Pages deployment; database: `alembic downgrade 0054` after a fresh backup.

## Global standards: country and currency (2027-01-02)

Founder: "make the game for global standards please. also currency based on the country selection while onboarding and they can change later".

- Club creation now asks for the country. The app guesses it from the device (time zone, then language) and the player can change it. The home city is free text (2 to 32 characters, same server check as before), with suggestions for India and the main cricket countries.
- Money shows in the player's currency: India, Pakistan, Bangladesh and Nepal keep lakh/crore ("₹40 Cr", "Rs 40 Cr"); everyone else sees thousands and millions ("£400M", "$400M", "€400M"). Display only: the purse stays one integer unit for every player (1 unit = 1 lakh = 100,000, ADR 0003) and there are no exchange rates, so rivals bidding on the same player always compare the same number. Money fields are typed in whole lakh, or in millions with one decimal.
- Settings has a new "Country and money" section: country and currency can be changed any time (any listed currency with any country). New `PUT /v1/me/region` (validated against the ISO list, rate limited, writes only the account row, never the ledger). `/v1/me` returns `country` and `currency`; `POST /v1/clubs` takes an optional `country` (older web builds still work without it).
- Private: country and currency are in the player's own data export and cleared on account purge; never on public profiles (test).
- Counts use the device's number style (was fixed to Indian grouping). Staff console counts too.
- One weekly reset for everyone: scouting and ad-reward weeks now start Monday 00:00 UTC (was Asia/Kolkata), and Scout shows the reset in the player's local time. Scouting policy is now `scout-v3`; only the week boundary changed, so the scout-v2 simulation report still applies (same fee, same once-a-week limit). "Play now" falls back to UTC when the device gives no time zone. `accounts.timezone` defaults to UTC for new accounts.
- Server messages that quoted lakh ("must be 10 to 10000 lakh") now point to the range shown on the form, which is in the player's money.
- Migration 0056 (additive; renumbered from 0052 after the overseas rule took 0052, moderation 0053, playbooks 0054 and ad integrity 0055): `accounts.country` (ISO 3166 alpha-2, checked), `accounts.currency` (ISO 4217, checked), timezone default 'UTC'.
- Changed files: backend/alembic/versions/0056_account_region.py, backend/app/core/regions.py, backend/app/contracts/v1.py, backend/app/api/v1.py, backend/app/domains/clubs/service.py, backend/app/domains/accounts/privacy.py, backend/app/domains/scouting/service.py, backend/app/domains/ads/rewards.py, backend/app/domains/market/auctions.py, backend/app/domains/market/trades.py, backend/tests/api/test_region.py, backend/tests/test_regions.py, backend/tests/api/test_scouting.py, backend/dev/economy_sim.py, packages/contracts/openapi.json, apps/boundary/src/money.ts, apps/boundary/src/data/countries.ts, apps/boundary/src/data/cities.ts, apps/boundary/src/ui/RegionSelect.tsx, apps/boundary/src/screens/server/account/Region.tsx, apps/boundary/src/screens/server/account/Settings.tsx, apps/boundary/src/screens/server/CreateClub.tsx, apps/boundary/src/api/client.ts, apps/boundary/src/api/server.ts, apps/boundary/src/ui/kit.tsx, apps/boundary/src/ui/AppHeader.tsx, apps/boundary/src/validate.ts, money display and inputs in screens/server (GrantCard, Scout, Wallet, WalletHistory, ads/RewardCard, market/shared, market/Bid, market/Sell, market/Filters, squad/shared, squad/Home, trades/Trades, account/Support), screens/desktop/Bid.tsx, app/staff/operations.tsx, apps/boundary/unit/money.spec.ts, docs/status.md.
- Evidence (executed 2027-01-02, local Postgres, branch feat/global-standards):
  - Full backend suite: 722 passed, 2 skipped, 1 failed (`test_scout_copy_matches_the_scouting_policy`, the economy
    simulator's copy still said scout-v2). Fixed in `backend/dev/economy_sim.py`; rerun of economy sim, scouting,
    region and countries tests: 56 passed.
  - ruff: clean after 1 import-order fix. mypy app: no issues in 112 files. OpenAPI drift check: exit 0.
  - Web: `tsc --noEmit` clean; eslint on changed files 0 errors (warnings pre-existing); Floodlight colour check
    passed (185 files, no green); web unit tests 46 passed (6 new in unit/money.spec.ts).
  - Not yet done: staging migrations 0054 to 0056, deploy, and the human check on boundary-web.pages.dev (needs founder approval).
- Merged with the overseas rule (PR #33): one country choice at sign-up sets both the club's permanent home country (overseas rule) and the account's country and money (changeable in Settings). The city is free text with that country's suggestions, which closes the overseas rule's "cities are an Indian list" follow-up.
- Known limits: city and club names are still Latin letters only (server rule unchanged), so "São Paulo" is typed "Sao Paulo". The offline prototype screens (not the live game) still use "CR" credits. Currency names come from the browser, so very old browsers may show the code (e.g. "GBP") instead of the name.
- Risks: deploying on a Sunday between 18:30 and 24:00 UTC lets a player who already scouted that Kolkata week start a new UTC week early (at most one extra trip, once). Deploy on another day. Players who never pick a country see the device's guess, which can be wrong until they set it in Settings.
- Rollback: revert the PR; `alembic downgrade 0055` drops the two columns and restores the old timezone default (saved choices are lost and the app goes back to guessing). The old web build ignores the new fields.
## Privacy and consent (2027-01-02)

Founder: "do it" (privacy and consent: privacy policy, terms and conditions, cookie and advertising disclosures, consent management where applicable, account deletion, secure storage of personal information, age-related advertising restrictions). Decisions in docs/ADR/0012-privacy-and-consent.md. Policy `consent-v1`, text version `legal-2027-01-02`.

- Pages: /privacy, /terms and /cookies (working drafts, not lawyer-reviewed), readable before sign-in, linked from sign-up, the age screen, Settings, the Home notice and the desktop landing.
- Consent: the sign-up tick accepts the terms with the 13+ age and the server records the version and time; a stale version is refused; existing accounts get a non-blocking Home card; Settings "Privacy and ads" shows what was accepted, a one-time "I am 18 or older" confirmation and the personalised ads switch. Every choice goes to append-only `consent_events`.
- Age and ads: not confirmed 18+ means no personalised ads and no bonus videos (new ad integrity rule `adult_only`); personalised ads off by default, adults only (database check); offers and status carry `personalized` for the future provider.
- Deletion and export: export adds the consent record and bonus video history (no network hash); purge also erases consent events, resets personalised ads and clears stored network hashes.
- Secure storage: web security headers (nosniff, referrer policy, permissions policy, no framing). No CSP yet.
- Also fixed: the desktop landing said an Android store release was coming; it now says to install from the browser.
- Migration 0057 (additive; renumbered after global standards took 0056).
- Changed files: backend/alembic/versions/0057_privacy_consent.py, backend/app/{api/v1.py, contracts/v1.py, domains/accounts/consent.py, domains/accounts/privacy.py, domains/ads/integrity.py, domains/ads/rewards.py}, backend/tests/api/{test_privacy_consent.py, test_ads.py, test_ad_integrity.py, test_scouting.py}, packages/contracts/openapi.json, apps/boundary/{public/_headers, src/legal/content.ts, src/screens/legal/LegalPage.tsx, src/app/{privacy,terms,cookies}.tsx, src/screens/server/LegalNotice.tsx, src/screens/server/account/Settings.tsx, src/screens/server/squad/Home.tsx, src/screens/auth.tsx, src/screens/AgeGate.tsx, src/screens/desktop/Landing.tsx, src/api/{account,ads,age,client}.ts, src/ads/provider.ts, unit/{privacy,age}.spec.ts}, docs/ADR/0012-privacy-and-consent.md, docs/legal/*-DRAFT.md, docs/RELEASE_GATES.md, docs/status.md.
- Evidence (executed, local PostgreSQL): test_privacy_consent 15 tests with the ads, integrity and scouting suites 71 passed; full backend suite after merging global standards (#34) 922 passed, 2 skipped (6 min 10 s); migration upgrade, downgrade one step, upgrade clean; ruff and mypy clean (121 files); OpenAPI regenerated, drift check passes; web tsc clean, eslint 0 errors, colour check passed, unit tests 59 passed (after merge); local production build rendered /privacy, /terms, /cookies and sign-up in headless Chromium with no page errors.
- Risks: texts are unreviewed drafts; the 18+ confirmation is a self declaration; minimum age 13 may need parental consent in India (founder and counsel); no CSP yet; Render must be redeployed before the API side is live on staging (until then the web falls back: no Home card, Settings shows an error for the privacy section).
- Rollback: revert this PR and `alembic downgrade 0056`.

## Match engine integrity, spec 16 Phase A (2027-01-02)

Branch `feat/engine-integrity` (based on `feat/global-standards`, because its migration 0058 follows privacy and consent 0057, the region migration 0056, ad integrity 0055, playbooks 0054 and moderation 0053; merge #34 first). No engine code changed: v3–v7 are untouched, and the live engine stays v7.

- New tests on EVERY registered engine (v3–v7), `tests/properties/test_engine_rules.py`:
  - T20 rules on 120 matches each: two innings, at most 120 legal balls and 10 wickets, at most 4 overs per bowler, never the same bowler twice running, six legal balls per over, bat runs + extras = total, balls and wickets add up, bowlers not credited with run outs, the chase stops as soon as the target is passed, the result agrees with the scores.
  - Replays: the same seed gives the same ball-by-ball history; a match stepped one over at a time from stored state (as after a reconnect) ends exactly like one played straight through.
  - Knockout ties end in a Super Over or are marked for replay (1500 matches per engine).
  - Engine files import only the Python standard library: no database, clock, money, purchase or ad data can reach a result.
- v7 balance gates (`tests/properties/test_balance.py`): side symmetry 0.45–0.55; no fixed plan beats adaptive by 56% or more; the phase script under 56%; a squad rated 5 points higher wins 58–90% (upsets still happen).
- v7 realism (`tests/properties/test_engine_realism.py`), 600 matches vs the Cricsheet IPL calibration: first-innings mean 193.8 (real 186.5), sd 39.1 (34.8), wickets 7.06 (6.29), chase wins 50.8% (48.2%), sixes 18.2 (16.4), fours 33.4 (30.0), extras 16.3 (18.0). **Gap:** all-out first innings 16.0% vs 6.4% real. Recorded as a calibration item for a future engine; the test stops it getting worse.
- **Bug found and fenced:** a club's saved Impact choice "auto" never reached the engine, so the swap the Plan screen promised never happened. It is now passed to new matches only while the new flag `auto_impact` is on (migration 0058, default OFF). Evidence says keep it off: on v7 the automatic swap wins only 447/986 = 45.3% against never swapping (auto vs auto 51.5%), because when bowling first it sends off an opener, anchor or keeper who has not batted yet. The Plan screen now says automatic swaps are switched off for now (`auto_impact_active` in GET /v1/club/tactics). Fixing the choice needs a new engine version.
- Still open (need engine v8, founder approval, golden tests and balance evidence): Super Over uses no manager input and its balls are not in the scorecard; free hit also removes run-outs; spin-bowling all-rounders are treated as pace; captain has no effect; no part-time bowlers; "adaptive" bowling equals "balanced"; Impact Player cannot be switched off per competition; automatic Impact choice (above); all-out rate. Not engine code: auto-simulated matches store seed, version and pitch but not the team snapshot and plans; no test yet for a live match whose worker stalls.
- Changed files: backend/tests/properties/test_engine_rules.py (new), backend/tests/properties/test_engine_realism.py (new), backend/tests/properties/test_balance.py, backend/tests/api/test_inbox_tactics_aging.py, backend/app/domains/clubs/tactics.py, backend/app/contracts/v1.py, backend/alembic/versions/0058_auto_impact.py (new), packages/contracts/openapi.json, apps/boundary/src/api/client.ts, apps/boundary/src/screens/server/squad/Plan.tsx, docs/status.md.
- Evidence (executed 2027-01-02, local Postgres): full backend suite 753 passed, 2 skipped (9m56s), including the 25 new rules tests, v7 balance gates (87s), the stronger-squad test, the realism test and the auto-Impact evidence test; new tactics test passed after first failing as expected; ruff clean; mypy no issues in 112 files; OpenAPI drift exit 0; web tsc clean, eslint 0 errors, Floodlight colour check passed.
- Rerun after merging the renumbered migrations and the overseas rule (2027-01-02): full backend suite 881 passed, 2 skipped (12m59s); alembic single head 0055 (now 0056 after playbooks took 0054); ruff clean; mypy no issues in 118 files; OpenAPI drift exit 0.
- Risks: none to live matches (flag off; engines unchanged). The new property tests add about 3 minutes to the backend suite.
- Rerun after merging playbooks (0054) and the region migration (2027-01-02): full backend suite 921 passed, 2 skipped (12m28s); ruff and mypy clean; OpenAPI unchanged. Then renumbered to 0057 after ad integrity took 0055.
- CI fix (2027-01-02): two old tests failed by chance on GitHub (the same commit passed on the other run). `test_specialisations` measured the labelled share on one random 18-man squad (fails about 1.5% of the time; now squad plus 200 free agents). `test_staff_console` rate limit: a burst crossing a clock-minute boundary was not blocked (now sends a second burst). Both files: 9 passed.
- CI fix 2 (2027-01-02): `tests/race/test_outbox_sequence_atomic_and_at_least_once` drained at most 50 batches of 20; with over 1000 events from earlier tests in the shared test database, its first event was reached only on the second drain and never retried (reproduced locally, same assertion). It now drains until empty in batches of 100. The CI e2e seed (`backend/dev/e2e_seed.py`) always listed the two weakest players and failed when a sale would unbalance the squad (ROSTER_INVALID); it now skips those. Seed run 6 times against a local test API: 6 seeded.
- Merged playbooks (#41), which fixed the same outbox test its own way; kept that version (2027-01-02).
- Renumbered to 0058 after privacy and consent took 0057 (2027-01-02).
- Rollback: revert the PR; `alembic downgrade 0057` removes the flag row.

## Match engine v8, spec 16 Phase B (2027-01-02)

Branch `feat/engine-v8` (on top of `feat/engine-integrity`, PR #35). Everything new plays only while the new flag `engine_v8` is ON (migration 0060, default OFF). v3–v7 are unchanged and frozen; matches already started keep their engine, and replays use the engine stored with the match.

- Engine v8 (`backend/app/engine/v8/engine.py`, standard library only, each change behind its own frozen switch so its effect can be measured alone):
  - Super Over: uses the manager's saved picks (three batters and a bowler, new "Super Over picks" screen under Squad) when still legal, its own context (not the second innings' wickets), and records every ball; the scorecard has a new Super Over section.
  - Free hit: a batter can still be run out (v7 removed every wicket).
  - Spin-bowling all-rounders bowl as spinners (v7 used the role, so they bowled as pace).
  - Captaincy: the captain (or vice-captain when the captain is not playing) steadies the XI under pressure, a small bounded nudge fixed at kick-off. The Captaincy screen already says so when `captain_effect` is true.
  - Part-time bowlers: a batter with bowling 30+ may bowl (4-over cap); live match lists them as "part-time". The XI still needs five frontline bowlers.
  - "Adaptive" bowling now reads the match (new ball, death overs, chase rate); in v7 it equalled "balanced".
  - Impact Player can be switched off for a whole league (Create league shows an "Impact Player" on/off choice only while v8 is on; the server refuses "off" otherwise). Live matches in such a league have no Impact panel and the server rejects swaps.
  - Better automatic Impact swap, made at the start of the second innings (a batter in for a bowler who has finished, or a bowler in for a player who has finished batting). While v8 is on, the saved "Auto" choice counts as active, so the founder has one switch, not two.
  - Calibration refit: all-out first innings 16.0% (v7) to 7.5% (real 6.4%).
- Not engine code, also behind v8 where it changes play: automatically played matches now store their origin (team snapshots, saved plans, pitch) in `matches.origin`, private like the seed (never in a DTO; test replays it exactly). New tests for a live match whose worker stalls (catches up one over at a time), two workers on the same over (applied once) and a worker that dies mid-over (no trace; the next one applies it).
- Evidence (executed 2027-01-02, `dev/engine_v8_evidence.py`, 600 matches; 500 matched seed pairs with sides swapped for balance):
  - Realism, v7 to v8 (real): first-innings mean 193.8 to 188.2 (186.5), sd 39.1 to 37.3, wickets 7.06 to 6.84 (6.29), all out 16.0% to 7.5% (6.4%), chase wins 50.8% to 52.9%, sixes 18.2 to 17.3 (16.4), fours 33.4 to 32.1, extras 16.3 to 16.4.
  - Balance on v8: side symmetry 49.0%; against adaptive: always attack 30.2%, always safe 11.5%, balanced 31.3%, defend only 51.4%, phase script 52.6% (gate: under 56%); squad rated 5 higher wins 59.7% (gate 58–90%).
  - Automatic Impact swap vs never swapping: 50.8% on v8 (v7: 45.3%); auto vs auto 50.2%.
  - Tests: v8 golden fixtures + T20 rules on v8 45 passed; new v8 balance, auto-Impact and realism gates 3 passed (225s); v8 wiring tests 11 passed; web tsc clean, eslint 0 errors (warnings pre-existing), Floodlight colour check passed (190 files), web unit 53 passed.
- Full backend suite on the merged branch (executed 2027-01-02, before renumbering to 0058): 960 passed, 2 skipped, 1 failed (19m08s). The failure, `tests/race/test_jobs.py::test_outbox_sequence_atomic_and_at_least_once`, is in code this branch does not touch and happened while three suites ran at once; rerun alone 3 times: 8 passed each time.
- Changed files: backend/app/engine/v8/ (new: engine.py, __init__.py, cricket-baseline.json), backend/app/engine/registry.py, backend/pyproject.toml, backend/alembic/versions/0060_engine_v8.py (new), backend/app/contracts/v1.py, backend/app/api/v1.py, backend/app/domains/clubs/tactics.py, backend/app/domains/leagues/service.py, backend/app/domains/leagues/season_run.py, backend/app/domains/match/live.py, backend/dev/engine_v8_evidence.py (new), backend/tests/golden/test_v8_engine.py + fixtures/v8_golden.json (new), backend/tests/api/test_engine_v8_wiring.py (new), backend/tests/properties/test_balance.py, backend/tests/properties/test_engine_realism.py, packages/contracts/openapi.json, apps/boundary/src/api/client.ts, apps/boundary/src/screens/server/squad/SuperOver.tsx (new), apps/boundary/src/screens/server/squad/Plan.tsx, apps/boundary/src/screens/server/squad/index.ts, apps/boundary/src/screens/server/SquadList.tsx, apps/boundary/src/registry.ts, apps/boundary/src/screens/server/league/League.tsx, apps/boundary/src/screens/server/league/Match.tsx, docs/status.md.
- Known limits: if `engine_v8` is turned off later, leagues created without the Impact Player go back to allowing it (older engines always allow the swap). Super Overs happen only in knockout ties, so most players will rarely see the new section.
- Risks: v8 changes results (that is the point), so turning the flag on should happen between seasons or at a quiet time; matches already live finish on v7. The property tests add about 4 minutes to the backend suite.
- Rollback: turn `engine_v8` off (new matches go back to v7 immediately). Full rollback: revert the PR and `alembic downgrade 0059` (drops the flag, `leagues.impact_player`, `matches.origin`, `club_tactics.super_over`; saved Super Over picks are lost).
- Renumbered to 0059 after auto Impact took 0058, then to 0060 after notification preferences took 0059 (2027-01-02).
- Full backend suite after renumbering to 0059 (executed 2027-01-02, fresh DB): 992 passed, 2 skipped, 0 failed (27m44s). After merging the base with #35 and #41: targeted outbox, migration chain, v8 wiring and playbook tests 35 passed.
- Not yet done: staging migration 0060, deploy, human check, and the founder's approval to turn `engine_v8` on.

## Primary button restyle (2027-01-02, owner direction, not deployed)
- Change: `.bp .btn.p` in `apps/boundary/src/ui/kit.tsx` is now a straight (0px radius) championship-yellow key: vertical gradient #FFE15B to #F4C421, 1px #E9C13A edge, fine-grain noise at low opacity, inset highlights and a 3px directional base, Barlow Condensed 800 italic uppercase in #061722, a chevron added by CSS, hover/pressed/focus (cyan)/disabled/loading (`aria-busy`) states. Every `btn p` in the web app (47 files) picks it up; the Notifications card buttons use it too.
- DEPARTS FROM the Floodlight rules in CLAUDE.md, pending founder confirmation: cobalt is the primary fill (now yellow), amber is reserved for Coins and seams, no drop shadows (this has a base and soft shadow), 6px radius (now 0), and the focus ring is cobalt (now cyan). The colour check still passes because #FFD32D is not one of the guarded values. If not confirmed, revert the one CSS block.
- Not covered: the few primary buttons with inline cobalt styles (for example the not-found page) and the italic face: no italic Barlow file is bundled, so the browser slants the 800 face.
- Checks: typecheck clean, colour check passed; see the commit for the Playwright and unit results.

## Tab navigation component (2027-01-02, owner direction, not deployed)
- New reusable `apps/boundary/src/ui/TabNav.tsx`: equal-width text tabs, 1px separators, hairline baseline, one 4px straight cyan underline that slides in 200ms (off under reduced motion), arrow/Home/End keys, cyan focus ring. Used by Notifications (All, Unread (n), Action (n); counts are real inbox data; the selected tab is kept for the session). The section heading is now "Requires attention".
- Departs from Floodlight, pending founder confirmation: cyan (#08D5EC) for active text and the underline, and #041923 is not used (the component is transparent on the app background). Revert by swapping the colours in the component's CSS string.

## Card surface (2027-01-02, branch feat/notifications-standalone)

Owner-directed restyle of `.bp .card` and `.bp .raise` in `apps/boundary/src/ui/kit.tsx`, plus a shared `Card` component. Applies app-wide (~350 usages).

- Radius 0, navy gradient (110deg, #0C2D40 to #051923), 1px silver-blue border (brighter top/left, darker bottom/right), inner highlight, ~3% noise, diagonal blue bands at the left edge, and a soft `0 3px 8px` box shadow.
- **Departures from Floodlight, pending founder confirmation:** 6px data-panel radius (now 0), silver-blue borders, diagonal graphics, and drop shadow on all cards. The cobalt glow on the single live item still overrides border and shadow.
- Executed: typecheck clean; `check:colors` passed (188 files); unit 52 passed; Playwright 10 passed. Canvas screenshots checked: Notifications, S07 Activity, S25 League.
- Risk: visual change across every screen; not yet deployed. Rollback: revert this commit.

### Notifications visual pass (2027-01-02)
Silver icons, solid 1px icon/text divider, uppercase tags, amber tags (`var(--bail)`) on time-critical kinds (Outbid, Ending soon, Match soon, Line-up), time and chevron on one line. Departure from Floodlight, pending founder confirmation: amber is reserved for Coins and seams.

### Notifications polish (2027-01-02)
- Card border lightened app-wide (shared `.card/.raise` rule, base #8FB6CC). Departure from Floodlight, pending founder confirmation.
- Tag row to title spacing is 10px on notification cards.
- Lead-card cobalt glow removed; live countdown on Outbid / Ending-soon cards (backend payload `end_at`, needs API redeploy); card CTA buttons removed (whole card is the tap target).

### Notifications audit pass (2027-01-02)
- Unread cards keep a bright title; read cards dim (NEW chip tried and removed at the owner's request). "Mark all read" sits on the first section heading.
- Ended auction notices leave "Requires attention"; the ended clock is muted, not amber.
- Match-soon cards get a live countdown ("Started" when it passes). Eyebrow and countdown 12px, body 14px.
- Whole-card screen-reader label now includes new state, tag, title, body, clock and action. Visible focus ring on cards.
- Card gradient set to a middle darkness (`#0A2636` to `#04151F`). Shared `.card/.raise` rule, so it applies app-wide. Departure from Floodlight, pending founder confirmation.
- Removed unused `ago` and `ctaFor`. Not built: per-card dismiss, load more past 50.
- (2027-01-02, later) Notification body text wraps without orphan words; "₹4.20 Cr" never splits. Chevron silver. Tag and countdown 13px. Canvas sample now includes read cards.
- (2027-01-02, later) Unread notifications show a small red dot after the title (owner request). Floodlight reserves coral for live state only; this file was added to the colour-guard allow-list. Pending founder confirmation.
- (2027-01-02, later) Reusable `.boundary-timer` countdown text style in `ui/kit.tsx` (Barlow Condensed 900 italic, tabular numerals, red gradient #FF8A7C/#FF6662/#FC4949, soft drop shadow, text only). Used for live clocks on notification cards. Red gradient departs from Floodlight (amber for Coins/seams, coral live-only); pending founder confirmation.
- (2027-01-02, later) Notification eyebrow tags removed (they repeated the title). Countdown now sits on the title line at the card's right edge, 13px.

- Notifications: red unread dot removed at owner request (2027-01-02); unread is now shown only by the brighter title. Its colour-guard allow-list entry was removed too.

## Deploy record: Notifications web (2027-01-02)
- Web only, published to Cloudflare Pages (`design/floodlight-canvas-and-web` and `staging` aliases), bundle entry `9e0a5b17…`; secrets scan clean.
- Not deployed: API redeploy, migrations 0052 and 0053 (need DB backup and founder approval). Prefs panel and auction countdown data are inactive live until then.
- Evidence: web typecheck, colour check, 55 unit and 10 Playwright passed on the final code. Backend full run stopped at the first failure: 613 passed, 2 skipped, 1 failed (`tests/race/test_jobs.py::test_outbox_sequence_atomic_and_at_least_once`), which passes 3 of 3 when that file is run alone. Not proven unrelated; the suite was not re-run without `-x`.
- Human check on the deployed app: the Home bell still opened Club Activity (s07). Fixed in `a7bc9b3` (bell now opens `/notifications`), redeployed and re-checked: bell opens Notifications, a card opens Leagues.
- Rollback: redeploy the previous Pages deployment from the Cloudflare dashboard; revert `a7bc9b3` and the branch commits for code.

## Deploy record: privacy and consent + Notifications to production web (2027-01-02)
Founder: "complete, deploy on production and retest on production".
- Code: PR #45 (`merge/notifications-privacy`, supersedes #37) merged as `3b20cc4`: Notifications on top of privacy and consent (#44) and engine integrity (#35). The notification prefs migration was renumbered to 0059 (down_revision 0058). Four react-hooks lint errors in the Notifications screen were fixed, and the outbid test now compares instants instead of strings ("Z" and "+00:00" were both being written).
- CI on #45: backend, e2e, e2e-api, web, mobile and reference checks all passed. Local: migration upgrade, downgrade to 0057, upgrade clean; ruff and mypy clean (123 files); OpenAPI drift check passes; web lint 0 errors, tsc clean, 69 unit tests passed, colour check passed.
- Staging database: backup taken first (0058, 71 tables, 17,430 rows), then upgraded to 0059. Read-only check: `notification_prefs` exists with 0 rows, `fixtures.reminder_sent_at` exists, flags unchanged (`ads_rewarded` still off).
- Web: built from a clean detached worktree at `3b20cc4` with its own `npm ci`. Secret scan ok (18 files). `dist` contains `legal-2027-01-02`, "Cookies and ads" and the Notifications screen. Pages deployment 622b85aa on the production branch. https://boundary-web.pages.dev/privacy returns 200 with `x-frame-options: DENY` and permissions policy.
- Human check (https://boundary-web.pages.dev, Tempo browser tab, phone width, tab not signed in online): sign-up shows the 13+ tick with Terms of Play and Privacy Notice links and the Cookies and ads line. /privacy, /terms and /cookies render with version legal-2027-01-02 and the draft notice. Tapping "Cookies and ads" on Terms opens /cookies. /notifications renders (Requires attention, Today, Yesterday, countdowns). Settings in local mode shows no privacy section, as designed; that section is on the signed-in online Settings only. No page errors and no failed network responses.
- Not checked live: the signed-in flows (Settings "Privacy and ads", the Home consent card, notification preferences). They need an online sign-in, and the Render API still runs an older build without `/v1/me/privacy` and `/v1/inbox/preferences`. Covered by backend and unit tests only until the API is redeployed.
- Founder actions: redeploy the Render API; lawyer review of the drafts; operator name and contact address; choose the ad network; decide on 13+ versus parental consent for India; add a CSP.
- Rollback: web: redeploy the previous Pages deployment; code: revert `3b20cc4`; database (after a fresh backup): `alembic downgrade 0058` drops notification prefs, `alembic downgrade 0056` also drops consent.
- Correction (same day): Pages deployment 622b85aa was built without the app's env file, so the web had no API address and ran in local mode. Rebuilt the same commit with the staging env and redeployed as a79c8bb4; the live bundle now contains the API host. Publish rule: copy `apps/boundary/.env.staging.local` to `.env.local` in the clean worktree and grep `dist` for the API host before deploying.
- Render API was redeployed by the founder: `/v1/me/privacy` and `/v1/inbox/preferences` answer 401 without a token (they exist).
- Signed-in human check (club RR, a79c8bb4): Settings shows "Privacy and ads" with the legal links, "You have not accepted them yet" and I accept, the 18+ panel and "Personalised ads: off", plus Export my data and Delete account. The Home bell opens Notifications with the real inbox (Season started, Season is full, You are leading). The gear opens preferences loaded from the API (Match reminders off by default, the others on). No page errors, no 4xx/5xx responses. I did not tap accept, 18+, or change any preference, because those would write real choices to the player's account.

## Deploy record: Notifications web, second deploy (2027-01-02)
- Web only. Merged the design branch (migrations 0053-0056 there), renumbered notification prefs to 0057, published entry `8f83a317…` to both Pages aliases. `check-dist-secrets` ok.
- Executed checks: typecheck 0, colour guard passed (195 files), unit 66 passed, Playwright 10 passed. Backend full suite on the merged tree: 911 passed, 2 skipped, 1 failed (`tests/race/test_jobs.py::test_outbox_sequence_atomic_and_at_least_once`); the same file passes alone (8/8) and with test_notifications (12/12). Cause not proven; likely shared-outbox test isolation.
- Human check (Tempo browser tab, live): Home loads on the new bundle, bell opens /notifications, header, tabs, day sections, cards, trophy and gavel icons render, no horizontal overflow. Countdown timers, Requires attention and the prefs panel were not seen live: the live API has no notification routes yet.
- NOT done, needs founder: staging DB backup and snapshot, `alembic upgrade head` (0052-0057), Render manual redeploy. Expect a 0057 number clash with the consent migration on another branch.
- Rollback: redeploy the previous Pages build; no DB change was made.

## Update 2027-01-02 (Welcome + franchise onboarding redesign, deployed to production on founder request)
- Owner references: S01 Welcome (stadium photo, email + Google), S03 "Create your franchise" (Step 1 of 2), S04 "Customize franchise" (Step 2 of 2). The starting-squad step is dropped (owner choice): the squad and purse are granted server-side with the franchise and show on the Squad tab.
- Backend: migration 0062 adds nullable `clubs.manager_name` (2-32 chars, same name filter). `POST /v1/clubs` accepts optional `manager_name`; `ClubOut` returns it; privacy export includes it; account anonymisation clears it. Absent field keeps the old idempotency hash. OpenAPI re-exported. New tests in backend/tests/api/test_v1.py. MIGRATION: needs a staging DB backup, then `alembic upgrade head` by hand, then the founder's manual Render deploy. The web build that sends `manager_name` must not go live before the API accepts it (older API answers 422 to the unknown field).
- Web: new src/screens/franchise.tsx (draft store, step header, Jersey art, swatches, Customize screen); canvas prototype (onboarding.tsx) and real server screens (CreateClub.tsx, CustomizeClub) share it. Kit colours offered: blue, red, yellow, purple, white, black (no green); secondary must differ from primary (DB check). Crest/pattern lists are the server's.
- Executed: tsc 0; check:colors passed (204 files, no green); unit 69 passed; Playwright 10 passed on a fresh build; backend test_v1.py 20 passed (scratch DB). Full backend suite: see the final line of this entry.
- NOT verified: the real CreateClub/CustomizeClub against a live API; live human check (nothing deployed from this work); keyboard, screen-reader and large-text behaviour.
- Pending founder confirmation: Google four-colour G (colour-guard exception), photo licence and green pitch in it, age tick box removed (confirmation is stated in the terms line), square (radius 0) Google button/inputs, chevron on primary buttons only where the references show one, the cyan (#08D5EC) accent on progress bars and links, "Franchise" naming replacing "team/club" on these screens, Manager name stored on the club.
- Rollback: revert the commit; `alembic downgrade 0059` drops manager_name (data in that column is lost).

## Web Content Security Policy (2027-01-02)
Founder: "complete all your tasks" (CSP was the open privacy-phase risk).
- `apps/boundary/scripts/csp.js` builds the policy from the bundle's own `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_SUPABASE_URL`: scripts only from the site (no inline script, no eval), connections only to the site, the API and Supabase (https and wss), images from the site, data:, blob: and Supabase, no plugins, no framing, base and form targets the site only. Styles allow inline (react-native-web's runtime style sheet and the boot splash). `web-postbuild.js` writes it into `dist/_headers` and prints the API host, or "NONE: local mode", so a build without an API address is visible (the cause of the 622b85aa regression).
- zod runs `jitless`: zod 4 otherwise compiles object parsers with `new Function`, which the report-only trial caught.
- Trial: enforced on a preview (pages and Supabase load; a request to an unlisted origin is blocked). Report-only on production while signed in as club RR, touring Home, Auction, Squad, Leagues, Club, Notifications, Wallet and Settings: first run 2 eval reports (zod), after the jitless fix 0 reports.
- Evidence: unit 75 passed (6 new), tsc clean, lint 0 errors, colour check passed, dist secret scan ok.
- Not covered by the trial: a live match (Supabase Realtime over wss is allowed), Google sign-in (a top-level redirect, not limited by this policy). When an ad network is chosen, add its origins to `csp.js`.
- Rollback: revert this PR and redeploy, or build with `BOUNDARY_CSP_MODE=report-only` to stop enforcing.
- Notifications tab cyan (#08D5EC): left as is. It was owner-directed (see "Tab navigation component") and is still pending founder confirmation against Floodlight.

### CSP enforced in production (2027-01-02)

- PR #49 merged as 4c6e4b7. Built from a clean worktree at that commit, with `.env.local` copied from the staging env (gitignored). Postbuild logged `CSP (enforce); API boundary-api-staging-o7y9.onrender.com`; check-dist-secrets ok (18 files); `dist/_headers` has one `Content-Security-Policy:` line and no Report-Only line.
- Deployed to Cloudflare Pages production branch as deployment f3ac10d6. `curl -sI https://boundary-web.pages.dev/` returns `content-security-policy: default-src 'self'; script-src 'self'; ...` (enforced).
- Human check (founder rule), signed in as a real club in the Tempo browser tab: Home (terms card, country card, next fixture), Auction (20+ auctions live, My bids (2 open)), Squad (18 of 22), Leagues (2 seasons), Club, Notifications (live inbox), Wallet, Settings (Privacy and ads section). 0 CSP violations, no page errors. Only HTTP errors: 404 from `/v1/shop` and `/v1/daily/status`, which are the expected "Not available" answers while the `shop` and `daily_reward` flags are off.
- Not covered: live match over Supabase Realtime (wss origin is allowed), Google sign-in redirect. Watch for these on the next live match.
- Rollback: redeploy the previous Pages deployment (74f152ed, report-only), or rebuild with `BOUNDARY_CSP_MODE=report-only`.

### Franchise onboarding polish, deployed (2027-01-02)

- Changes: S03 "Create franchise" / S04 "Customize franchise" with one shared back + title header (`BackHeader`, also used by Notifications, Place a bid, group start); "1/2" step counter; fields restyled to the app panel style (teal border, cyan focus, cobalt glow on the focused field only); four crests with no captions, selected crest gets a check; disabled swatch struck through; primary buttons have no chevron, 16px label, pinned to the bottom (`StickyBar`); keyboard `:focus-visible` outline on all buttons; error text carries a warning icon; the "permanent" note and "change your design later" line were removed on owner direction.
- Checks run before the deploy (executed output): tsc exit 0; check:colors passed (205 files); unit 75 passed; Playwright 10 passed on a fresh non-staging build.
- Not verified: keyboard/screen reader/large text by hand, real CreateClub/CustomizeClub against a live API, full backend suite (never finished a run).
- Manager name: still NOT sent to the API (EXPO_PUBLIC_MANAGER_NAME off) until migration 0060 is deployed with founder approval.
- Pending founder confirmation: cyan accent, the palette departures, age tick removal, photo licence, removal of the "permanent" warning copy.
- Rollback: redeploy the previous Pages deployment, or revert this branch.

## Match engine v9, spec 16 rule gaps (2027-01-02)

Branch `feat/engine-v9` (on top of `feat/engine-v8`, PR #43). New matches use v9 only while the new flag `engine_v9` is ON (migration 0061, default OFF). v9 is the newest engine: when it is on, it wins over every older flag. It has every v8 feature, so leagues without the Impact Player and saved Super Over picks work with v9 alone. v3 to v8 are unchanged and frozen; matches already started keep their engine.

- Engine v9 (`backend/app/engine/v9/engine.py`, a copy of v8 with two switches, both frozen on):
  - RUN_OUT_V2: a run out can cost either batter (non-striker 49 of 107 run outs in Cricsheet 2023-24 training data) and can come after completed runs (0 runs 55, 1 run 47, 2 runs 2). The runs count for the striker, the bowler and the team. On the ball of a run out, the completed runs always stop one short of the target, so a chase is never won on a run-out ball. The new batter takes the end of the batter who is out. The same rule applies in the Super Over. Wicket events carry `player_out` (the batter who is out).
  - HIT_WICKET_POOLED: hit wicket can happen in any phase, at its pooled training share (about 1 in 1,800 dismissals). In v8 it happened only in the death overs.
  - Deliberately not simulated: penalty runs (none in 293 matches, 2023-26); fielding restrictions as a separate rule (the powerplay restriction is already in the per-phase calibration).
- Wiring: registry (`engine_v9` checked first; `V8_FEATURES = ("v8", "v9")`), `tactics.v8_enabled` (true while v8 or v9 starts new matches), the create-league check, and the Super Over scorecard (it lists a non-striker run out even if they faced no ball).
- Evidence (executed 2027-01-02, `dev/engine_v9_evidence.py`, 600 matches; 500 matched seed pairs with sides swapped):
  - Realism, v8 to v9 (real): first-innings mean 188.2 to 188.3 (186.5), sd 37.3 to 37.4, wickets 6.84 to 6.84 (6.29), all out 7.5% to 7.8% (6.4%), chase wins 52.9% to 52.5%, sixes, fours and extras unchanged.
  - Run outs, v8 to v9: non-striker share 0% to 44.8% (real 45.8%); runs completed on a run-out ball 0/1/2: v8 500/0/0, v9 248/247/12 (real 55/47/2). Hit wicket by phase (powerplay/middle/death): v8 0/0/3, v9 2/2/1.
  - Balance on v9: side symmetry 48.1%; against adaptive: always attack 30.8%, always safe 11.6%, balanced 30.6%, defend only 51.3%, phase script 53.5% (gate: under 56%); squad rated 5 higher wins 59.6% (gate 58 to 90%). Auto Impact vs never swapping 51.2%; auto vs auto 49.1%.
- Tests (executed 2027-01-02): full backend suite before the v8 renumber merge 1018 passed, 2 skipped, 0 failed (49m34s). After merging the renumbered v8 (a78bd25): golden, T20 rules on every engine, v8 and v9 wiring 220 passed (10m22s); migration chain 2 passed; `alembic heads` = 0061; local downgrade to 0060 removes the flag, upgrade adds it back off. ruff and mypy clean.
- Changed files: backend/app/engine/v9/ (new: engine.py, __init__.py, cricket-baseline.json), backend/app/engine/registry.py, backend/pyproject.toml, backend/alembic/versions/0061_engine_v9.py (new), backend/app/domains/clubs/tactics.py, backend/app/domains/leagues/service.py, backend/app/domains/match/live.py, backend/dev/engine_v9_evidence.py (new), backend/tests/golden/test_v9_engine.py + fixtures/v9_golden.json (new), backend/tests/api/test_engine_v9_wiring.py (new), backend/tests/golden/test_live_snapshots.py, backend/tests/properties/test_balance.py, backend/tests/properties/test_engine_realism.py, docs/status.md.
- Risks: v9 changes the result of matches that have a run out (18 of the first 40 golden seeds changed, the rest are identical). Turn it on between seasons or at a quiet time. Turning v9 off while v8 is also off switches the v8 features off too (same as turning v8 off).
- Rollback: turn `engine_v9` off (new matches go back to v8 if that flag is on, otherwise older). Full rollback: revert the PR and `alembic downgrade 0060`.
- To make v9 the engine new matches use: merge #43 and this PR (#35 is already in the base via #45); staging is at 0059, so run migrations 0060 and 0061 on staging; redeploy the API and worker; then turn `engine_v9` on. Not yet done: all of these, plus the human check.

## Franchise onboarding, shared fields and step changes, deployed (2027-01-02)

Deployed to production and staging on founder request (entry-cb511667…, merged with engine v8/v9 base fdad199).
- Changed: one shared field component (`apps/boundary/src/ui/FormFields.tsx`) now used by Welcome email and code, step 1 fields; labels normal case; helper text removed (only problems show); crest picker moved to step 1; crest is always solid (jersey pattern only affects the jersey); jersey patterns always open; smaller step 2 preview; tighter header gap.
- Migration `manager_name` renumbered 0060 to 0062 (down_revision 0061) to follow engine v8/v9. Not applied anywhere; manager name flag stays off.
- Checks run: tsc clean, colour check passed, 75 unit passed, 10 e2e passed on a fresh build, 11 backend tests (`-k "manager or migration or schema"`, scratch DB) passed, alembic single head 0062. Live check (signed-out Welcome, headless Chromium): email field and error state render, no chevron, 0 console errors.
- Not verified: signed-in step 1 and step 2 on the live site, full backend suite, keyboard/screen reader/large text by hand.
- Remaining raw inputs (about 45) elsewhere in the app are not on the shared component yet.
- Rollback: redeploy the previous Pages deployment (https://d993de61.boundary-web.pages.dev) or revert the commit.

## Engine v8 and v9 rollout to staging (2027-01-02)

Founder: "Yes means complete all the merge and everything and make the game latest and retest all".
- Code: #43 (engine v8) merged as 263f04d, then #48 (engine v9) merged as fdad199 after two docs-only catch-up merges (CI on the last code change f1d7f2f: backend, e2e, e2e-api, web, mobile, reference all passed; the merged head differed from it only in docs/status.md).
- Database: backup first, `dev/restore_drill_csv.py` with a kept snapshot in `~/.cache/boundary-wt/backups/pre-0060-20270102-1353` (0059, 72 tables, 17,435 rows, row counts equal, 7 ledger invariants pass, DRILL PASS). `alembic upgrade head` took staging 0059 -> 0061. Read-only check: `leagues.impact_player`, `matches.origin`, `club_tactics.super_over` exist; no match was in progress (match_attempts: 1 complete).
- Flags turned on: `engine_v9`, `engine_v8` (fallback if v9 is turned off), `auto_impact` (already implied by v8/v9) and `playbooks`. Still on: `engine_v7`. New matches use v9 as soon as the API runs the v9 code; matches already started keep their engine.
- Web: the live site (entry-cb511667, published by the onboarding session from feat/notifications-standalone merged with fdad199) contains the v8 screens (Super Over picks, Impact per league); checked by fetching the live chunks. I built fdad199 from a clean worktree too (tsc clean, lint 0 errors, colour check passed, unit 75 passed, dist secret scan ok, CSP enforced) but did not publish it, so the onboarding work stays live.
- Retest (executed): full backend suite on the merged tree 1023 passed, 2 skipped, 1 failed: `test_release_directory.py::test_release_rules` got 409 on its second release. It passed 6 of 6 reruns and in CI; it releases the last player of a random squad, which sometimes leaves no legal XI. Pre-existing flaky test, not touched by v8/v9; follow-up: pick a releasable player in the test.
- Not done: the Render API still runs the older build (its openapi has no Super Over picks), so the live game still plays v7 until the founder presses Manual Deploy. After that: signed-in human check (Super Over picks, a league without Impact, a v9 scorecard) on https://boundary-web.pages.dev.
- Rollback: flags off (`update feature_flags set enabled=false where name in ('engine_v9','engine_v8','auto_impact','playbooks')`); database `alembic downgrade 0059` after a fresh backup (drops the three v8 columns).

## Onboarding audit fixes and always-visible Google button, deployed (2027-01-02)

- Changed: audit fixes on Welcome and franchise steps 1 and 2, 24px field gaps, flat primary button (no yellow edge lines), "Franchise crest" heading matches other labels, Google button always shown (tapping it shows "Google sign-in is coming soon. Please continue with email for now." until the provider is enabled), new franchise e2e test.
- Deployed: production and staging, entry-950e4047 (live hash equals local build). Secrets scan ok (18 files), CSP enforced.
- Checks executed: tsc ok, colour guard passed, unit 75 passed, e2e 11 passed on a fresh non-staging build.
- Human check (headless Chromium, signed out, 392x846): Welcome shows the email field and Google button, tapping Google shows the coming-soon message, 0 console errors.
- Not verified: signed-in franchise steps on the live site, keyboard / screen reader / large text by hand, full backend suite (an earlier outbox race test failure is unresolved).
- Risks: Google sign-in stays off until the owner enables the Supabase provider and OAuth credentials (no Supabase change made). Primary button restyle is global.
- Rollback: redeploy the previous Pages build (entry-cb511667) or revert the commits on feat/notifications-standalone.

## Update 2027-01-02 (signed-out header fix, web only)
- Bug (founder report): when the sign-in session was gone but the app's local "signed in" flag was still set, the app kept showing club screens. Every screen said "Sign in to continue" under a header reading "Your club, ₹0, 0 coins", which looks like a real club with no money.
- Fix: on start, and whenever Supabase reports SIGNED_OUT, a device with no session forgets the account and goes to sign-in (/s01). A failed refresh because the network is down is not treated as a sign-out, so the offline read-only copy still works. The header shows a dash, never a made-up ₹0 or 0, until the wallet has loaded.
- Changed files: apps/boundary/src/api/session.ts (new, pure rules), src/auth.ts (sessionGone, onSessionGone), src/api/server.ts (forgetSignedOutDevice), src/app/_layout.tsx, src/ui/PhoneHeader.tsx, src/ui/AppHeader.tsx, src/screens/server/squad/Home.tsx, unit/session.spec.ts (new, written first and seen failing).
- Evidence (executed): web unit 79 passed (4 new); tsc 0; eslint 0; Floodlight colour check passed (203 files). Local production build against the staging API in a headless browser at 390x844: local flag set with no session, opened /squad → redirected to /s01, flag cleared (user null, onboarded false).
- Not tested: a real expired refresh token on the deployed site. Backend untouched; no migrations; no flags.
- Risks: a device whose session was silently lost now lands on sign-in instead of the old half-working screens (intended). Rollback: revert this commit and republish the web.

## Live match experience, feature set 17 (2027-01-02)

Branch `feat/live-match-experience`, PR #51. No migration, no engine or gameplay change. The feed and commentary are read-only views of overs already played.

- Backend: `app/domains/match/feed.py` (new, pure) builds these from the replayed state:
  - the scoreboard: both innings, target, current and required run rate, "need X from Y";
  - the batters at the crease, the partnership and the bowler's figures;
  - the last 4 overs;
  - template commentary, with wording chosen by a hash of fixture and ball;
  - milestones, partnership and chase notes;
  - a public timeline.

  `GET /v1/fixtures/{id}/live` adds `feed` and up to 3 `alerts` (public state plus the viewer's own options) and takes `?since=`. New `GET /v1/fixtures/{id}/watch`:
  - a spectator view with no tactical keys;
  - visible only to managers who can see the season (a private-league stranger gets 404);
  - off with the live flag;
  - the toss choice stays hidden until play starts.
- Web:
  - a sticky scoreboard;
  - an alert banner;
  - Live, Commentary and Timeline tabs (your own playbook decisions appear in your timeline);
  - the crease and bowler, and recent overs;
  - a "Just watch" toggle;
  - the spectator screen `watch?f=&s=`, linked from league fixtures and the lobby;
  - reconnection: backoff, a "Reconnecting / offline, as of …" banner, a full resync, and controls read-only while stale.

  An older API without `feed` falls back to the previous screen.
- Automatic continuation: the existing worker. A new test plays a match to the end with zero commands, and the reconnect view equals the spectator view.
- Evidence (executed 2027-01-02, after merging engine v9):
  - `test_live_feed.py` + `test_live_match.py` + `test_live_snapshots.py`: 73 passed (golden feed tests on engines v3 to v9);
  - full backend suite: 1055 passed, 2 skipped, 0 failed (17m37s);
  - ruff and mypy clean;
  - web: tsc clean, eslint 0 errors, colour check passed, unit 80 passed, build:web CSP enforce, check-dist-secrets ok.
- Process note: the feed module and its tests were written in the same pass, not strictly tests first.
- Changed files:
  - backend/app/domains/match/feed.py (new)
  - backend/app/domains/match/live.py
  - backend/app/contracts/v1.py
  - backend/app/api/v1.py
  - backend/tests/golden/test_live_feed.py (new)
  - backend/tests/api/test_live_match.py
  - apps/boundary/src/api/client.ts
  - apps/boundary/src/screens/server/league/LiveFeed.tsx (new)
  - apps/boundary/src/screens/server/league/Match.tsx
  - apps/boundary/src/screens/server/league/League.tsx
  - apps/boundary/src/screens/server/league/index.ts
  - apps/boundary/unit/livefeed.spec.ts (new)
  - docs/status.md
- Risks:
  - The 1 s poll per open live screen adds API load on Render free; Supabase Broadcast push comes later.
  - The template commentary can repeat.
  - The new screens need the Render API redeployed (`autoDeploy: false`).
- Rollback: revert PR #51 (no data or schema change).


## Match intelligence, spec 18 (2027-01-02)

Branch `feat/match-intelligence` from the base at 337ceef. Founder spec 18 "Match Intelligence and post-match analysis" (P0). Read-only: no migration, no flag, no engine change, and no change to any stored match.
- Backend: `GET /v1/fixtures/{id}/analysis` (policy `analysis-v1`, `backend/app/domains/match/analysis.py`). Only the two clubs in the fixture can read it (404 for anyone else) and only after the match is finished (409 before). It replays the stored origin through the engine that played the match, so every figure matches the stored result. Matches without an origin (before v8) fall back to stored totals with `detail: "totals"`. Returns:
  - summary with player of the match (awards-v1);
  - batting and bowling cards with extras;
  - phases, progression with run rate and required rate;
  - fall of wickets with chase context, and partnerships;
  - turning points (15+ runs or 2+ wickets in an over, top 6, in match order);
  - your own instructions only, and your own players with an impact score and their prior record.
  No seed, origin or opponent instructions leave the server.
- `GET /v1/me/matches?limit&before`: the club's finished matches, newest first, keyset cursor on `scheduled_at`.
- Web: new `mx` (analysis, four tabs: Summary, Scorecard, Charts, Your side) and `mh` (match history) screens. Links from result, scorecard (not for a no contest), club history and the leagues hub. Both reads are cached for offline reading. The Charts tab has a worm, a manhattan and run rate, all drawn in SVG with screen reader labels.
- Spec rows: 1 to 13 and 15 built. Row 14 "Recommended next actions" conflicts with the founder decision of 2027-01-01 (no advice anywhere). It is built as facts plus neutral links (tactics, squad) only, and waits for a founder decision. Row 13 "Strengths and weaknesses" is shown as facts (phase edges), not advice.
- Evidence (executed 2027-01-02):
  - backend `tests/api/test_match_analysis.py` 5 passed; related match and fixture suites 33 passed; ruff and mypy clean;
  - `packages/contracts/openapi.json` regenerated, `scripts/export_openapi.py --check` OK;
  - web `tsc --noEmit` exit 0, eslint 0 errors on the new files, colour check passed, unit 80 passed (5 new in `unit/analysis.spec.ts`);
  - local smoke run, then a browser check at 390 px against a local API (throwaway database): history chips, hero, all four tabs with no overflow, batting card runs reconcile (220 + 7 extras = 227), charts readable, "Your side" tables reconcile.
  - full backend suite on this branch: 1029 passed, 2 skipped, 0 failed (17m25s; the known flaky `test_release_directory.py::test_release_rules` deselected).
- Changed files: backend/app/domains/match/analysis.py (new), backend/app/api/v1.py, backend/app/contracts/v1.py, backend/tests/api/test_match_analysis.py (new), packages/contracts/openapi.json, apps/boundary/src/api/client.ts, apps/boundary/src/api/offline.ts, apps/boundary/src/registry.ts, apps/boundary/src/screens/server/league/Analysis.tsx (new), apps/boundary/src/screens/server/league/index.ts, apps/boundary/src/screens/server/league/Match.tsx, apps/boundary/src/screens/server/league/League.tsx, apps/boundary/src/screens/server/ClubHistory.tsx, apps/boundary/unit/analysis.spec.ts (new), apps/boundary/unit/fixtures/analysis-v1.json (new), docs/SCREEN_MATRIX.md, docs/screen-matrix-status.md, docs/status.md.
- Risks: the analysis replays the match on each read (cached offline on the device, not on the server); turning points can lean to the first innings in one-sided games; partners not recorded show as unnamed; older matches show totals only; the shared TabNav still uses the legacy cyan (existing Floodlight debt).
- Rollback: revert the PR. Nothing in the database changes.
- Not done: deploy (needs founder approval, the Render Manual Deploy, and a web build that keeps the onboarding work), then the signed-in human check on https://boundary-web.pages.dev.
