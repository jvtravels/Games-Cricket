# Release verification and operational gates
These are targets and instructions for future execution, not test results. V3 reference evidence is included. All tests must run against the intended version; retain actual timestamps/output, environment sizes, code SHA and failures. Build a CI gate for deterministic tests, a staging gate for real provider behavior and a founder checklist for policy/product. Never test paid provider capacity without authorization.

## A. Automated invariants — must be zero failures
- Postgres clean migration, forward upgrade on representative seeded DB, rollback-code compatibility, separate grants, CI secrets scan.
- Multi-account broken access: all object-ID endpoints, requests, market own max and club wallets, private league discovery/invite brute force, hidden opponent strategy/seed/tie data, staff routes, external callbacks, RLS receive/send, deleted/suspended token. At least one success and one denied test per permission type. Invalid/expired/wrong issuer/audience JWT and auth revocation.
- Ledger: every transaction balanced by currency; balances equal postings; no negative spendable; total minted/burned exactly; no duplicate business keys; escrow equals active leader max, slot count equals active reservations, no reserve on terminal auction; club owned+reserved <=22; unique player ownership, roster >=16 except explicit deletion caretaker; one valid XI+bench; no bypass through retirement/listing/snapshot/sell.
- Concurrency: 1000+ mixed bids/settlements/joins/commands on actual Postgres over many clients; verify contention both hot listing and spread listings, repeated keys/mixed payload, two auctions same wallet/slot, same max tie, deadline edge, max anti-snipe, delete/settle race. Exact result receipt; no lost update or overspend; expected rejects not failures. Reconcile after all workers stop/restart.
- Engine: valid regular/early chase/10 wickets/all-out/extras/wide/no-ball/free-hit/strike/over rotation/Impact legal cases; 10k seeded property matches with mixed eligible tactics, no invalid scorecard/score/overs/wickets; assert sum bat+extras = total, bowl quota and player uniqueness; cover repeated tie-break eligibility and bounded terminal. Golden replay origins + commands and checksums on fresh process/restore; unchanged auto default parity V3. Assert no live decision consumes RNG prevalidation. Side-swapped symmetry and paired strategies on >=1000 matched seeds; equal strength win share 45–55% excluding ties with confidence interval/difference reported; no universal tactic dominance under varied role/phase contexts (investigate any fixed policy consistently >=60% vs adaptive). No invented causal real-player stats.
- Calibration: fixed training comparison mean within 5%, SD within15%, phase RPO within10%, wickets within10%, all-out within5pp of V3 training empirical stats; retain held-out 2025/26 drift as limitation, no fitting holdout silently. Repeat published seed ranges and compare output. New v4 toss/scheduling defaults must preserve auto probability baseline; any deviation requires versioned decision and founder approval.
- Season: all 4/6/8/10 capacities, pair uniqueness, match count, format 1/2/3/7 per week, concurrent cap3, schedule collision/30min, last-seat and organizer leave races, invalid invites, commissioner change, no contest, exact NRR tie, bracket winner, no duplicate rewards, new season opt-in, auto caretaker/deletion, season end permanent roster.
- Economy: role-aware sim >=25,000 synthetic club-years with normal/high churn/low spend/no spend/low player release; add starter lock and league reward caps, escrow/wallet identities, system lots, rapid onboarding and collusion attempts. Assert uniqueness, slots, minimum squad, affordability>=85% active balances >=100, active full squads<40% normal scenario, median price movements ±20%/cycle, top-decile share <=25%; report stress failures/mitigations, no fabricated forecast. Live economics in beta need actual behavior and retention; no automatic policy shifts.
- Reward: coins only eligible fixture/season (logical unique keys, no practice or no-contest), cap windows UTC, repeated result callback, simultaneous two reward sources, shop item unique, inventory/equip ownership; premium never changes match, training, selection, bids or credit grants.
- Worker/outbox: kill before effect, after DB commit before dispatch, after external delivery before acknowledgment, stale lease claimant, duplicate event, restart with due work, >10sec match outage no compressed window, >10min recovery, 24h replay terminal, cancel stuck listing at45min; no loss of committed commands; all missed jobs repaired by reconcile. Object archive checksum verified and reproducible, no deletion on failed upload.
- Notifications/consent: correct recipient, quiet hours, token expiry, logout/rotation, no private strategy, no duplicate spam, deleted account never notified.
- Privacy deletion/export: reauth, other-user export denied, deactivation immediately, restore/caretaker semantics, no raw token/log or PII in history, prove listed retention.

## B. Staging capacity plan (not a forecast)
Start with tiny paid API+worker + test Supabase; use synthetic accounts and data in authorized isolated staging. Load in steps: 20/50/100 parallel active sessions first; then 200 only if tier limits allow, then 500 and 1,000 on appropriate tier with founder approval; distinguish open realtime connections, API clients, actual bidding writes, active matches. Run a 30min soak at each stage; 24h limited soak before launch. Use k6/Locust or minimal scripted client with current auth and private channels. Test mix 60% scoped reads, 15% bids, 10% tactics, 10% league/squad, 5% shop/free rewards (illustrative), separate hot-auction contention burst; simultaneous 10/50/100 live fixtures as tier permits with real 18s decision pacing. Instrument queue lag/DB locks. Avoid massive reused auth flows and exceeding vendor quotas. Record actual region, compute/RAM/pool configuration, DB size, request count, success/expected rule-reject/error, delivered events, billed/estimated provider usage.
| Target (initial, measure from Indian devices and server separately) | Stop/alert trigger |
|---|---|
| API GET p95 <=350ms server-side; client <=1s typical mobile network | sustained > target 10 min or 5xx>1% |
| Accepted bid/command DB commit p95 <=500ms server-side; client <=1.5s | missed deadlines, wrong receipt, any invariant violation |
| Broadcast commit-to-receive p95 <=1.5s when connected | gaps not recovered or >3s sustained |
| Over job lag p95 <=2s, p99 <=5s | >10s uses recovery; >60s heartbeat stale alert |
| Due auction settlement p95 <=5s (excluding intentional active-match pending) | >30s sustained, any stuck escrow |
| DB pool wait p95 <=100ms; CPU/RAM and DB/realtime/storage quota <70% typical | 70% alert, >85% scale/limit admissions; provider daily evaluation |
| Crash-free sessions >=99.5% in beta measured with sample size | crash blocks a core flow |
| No irrecoverable result, hidden seed, overspend, duplicate player/reward | immediately freeze writes and investigate |
These are proposed engineering SLOs, not provider guarantees. Record error budget and sample distribution; do not equate auth MAU quota with capacity. To scale: first query/index analysis, small projections, active subscription count, archive, batch; then app/worker RAM/CPU and DB plan; raise pool only after DB headroom; horizontal workers use same leases; add Redis/gateway only if measured bottleneck, not by user count. Set actual usage alerts in provider. Monitor India latency from low-end phones; if unacceptable benchmark Mumbai alternative before region migration.

## C. Cost and reliability
Estimate monthly USD = paid API+worker+DB + storage/egress/realtime overage+backup+SMTP+monitoring+store costs (one-offs separately). Track messages per match, auctions/page reads, peak simultaneous connections, incremental DB bytes/match, CPU job seconds, storage archive and egress per active manager. Illustrative minimum $14 beta and $39 public; estimates independent of founder labor and existing Claude subscription; actual invoices can differ. Alert at 70% quota and budget, 85% pause growth/raise plan with founder approval, 100% gracefully refuse new admissions (do not truncate active matches or steal user balances). Keep paid/store features off if DB restore and purchase reconciliation no longer assured. Test backup restore (fresh DB) and verified replay; RPO/RTO from contract; prove operational runbook and admin access. Independent security review before paid/public features; automated scans not sufficient.

## D. Android device and release
- Actual tests on low-end Android physical handset + midrange + newer device; min supported OS decided by pinned Expo SDK, test Android release (not just debug/emulator). 360/390/430dp, text scaling, talkback, rotation/keyboard, poor network, airplane mode, timezone change, low battery/notification permission denied, killed process/reinstall, auth expiry/rotation. Verify accessibility targets and core tasks.
- Create staging AAB/APK using exact signing/build instructions; private keystore/backups never in git; verify production config and flags, strip logging, remove all demo/test endpoints, assets/licenses checked; app identifiers original. Store internal/closed testing requirements vary by account, check current Play Console policy before submission. Confirm truthful listing, privacy policy/deletion support URLs, data safety forms, rights, age policy, support and consent. No fabricated ratings, historical accuracy or sponsor revenue claims.
- Manual E2E: two phones sign in/create clubs, 4+ test managers complete league; bid on same lot, lose/win, escrow released, change XI/train, join private/public, two live decisions, one offline, reopen, complete season, rewards and history. Account delete active and pending. Capture screenshots and trace IDs; list blockers. Human usability test five or more invited target users.
- Beta product metrics (proposed aspirational gates, not forecasts): onboarding completion >=70%, first league join/create >=50% of onboarded, D1>=35%, D7>=20%, D30>=10% with actual eligible cohorts and uncertainty; no paid ads to chase metrics until loop validated. Observe league time-to-fill, first-match delay, abandonment, live/auto tactical advantage, complaint and auction affordability. Failing targets triggers iteration, not fake metrics or compulsory payouts. Do not claim 10/10.

## E. Go/no-go checklist
- [ ] Founder approved product defaults and compatibility, P0 security+integrity+recovery all pass.
- [ ] P1 all player screens real or intentional gated state; staff hidden; accessibility/physical E2E, restore/monitoring/load budgets evidenced.
- [ ] Original assets + calibration attribution; policy/privacy/terms/contact and store review complete; no deployed demo code.
- [ ] Release version ruleset/hash and rollback/runbook recorded; support ownership, incident channels, migration backup.
- [ ] Pilot invited release then gradual rollout approved; feature kill switches tested; disable new registrations first at overload.
- [ ] If enabling ads: signed verification, cap, consent, age/store privacy, spoof and duplicates tested.
- [ ] If enabling purchase: approved SKUs, server verification/ack/refund/restore/reconciliation, store/legal/tax review.
- [ ] If enabling vouchers: qualified legal/platform signoff, funded sponsor inventory, age/geography/terms and independent claim, no paid eligibility.
- [ ] If enabling sponsors: content rights, clear disclosure and consent, verified aggregate reporting and moderation.
Public free core can ship without the last four flags; no P2 activation until corresponding approval.

### E status (2027-01-01, quality plan phase 7, PRI-168)
Recorded from the repository and executed local evidence only. Nothing has been measured on staging or on a phone. "Done" means done for the web pilot on local evidence, not certified. PRs #2 to #5 are open and not merged, so their fixes are not on the main branch yet. Status sections named below are in `docs/status.md`.

| Criterion | Status | Evidence | What is missing |
|---|---|---|---|
| Founder approved product defaults and compatibility | blocked on founder | "Open founder decisions" below; `docs/economy-sim-report.md` "Launch policies (2027-01-01)" | The 8 decisions below |
| P0 security | partial | PR #3 (fail-closed settings, ad callback HMAC first, trade party checks, ledger key conflicts, stored 4xx receipts, dist secret scan); "staff console" section (denials audited, not-found to non-staff) | Independent security review (section C); real Supabase JWKS on staging; merge #3 |
| P0 integrity (ledger, ownership) | partial | Migration 0001 DB triggers (balanced, immutable journal; balances only via entries; club balance >= 0); `tests/api/test_ledger_invariants.py`; backup drill ledger checks (this phase) | 1000+ client concurrency run on real Postgres (section A); PR #5 load test is 200 clubs on one laptop |
| P0 recovery | partial | PR #2 (per-row sweep isolation, dead-letter after max tries); "free hosting: worker inside the API" section; backup and restore drill executed locally (`backend/dev/backup_drill.py`, `docs/staging-runbook.md`) | Drill against a staging backup or read-only dump; measured RPO/RTO; worker-stale alert; merge #2 |
| P1 player screens real or intentionally gated | partial | `docs/screen-matrix-status.md` | Screen 48 support/report is local only (founder decision below); other Partial rows in that file |
| Staff hidden | done | "staff console" section: `/staff/operations` not linked, `noindex`, non-staff get not-found; grants only via CLI with audit | Real MFA sign-in on staging |
| Accessibility evidence | partial | PR #4 (axe on 5 screens, 0 serious/critical); "signed-in Lighthouse" section (Squad a11y 100) | Screen reader pass on a device; remaining screens |
| Physical E2E | blocked on founder | None yet | Native Android testing on physical devices (founder decision below); two-phone manual E2E from section D |
| Restore evidenced | partial | Local drill PASS (status "Update 2027-01-01 (launch groundwork ...)") | Same drill from a staging backup, run by the founder |
| Monitoring evidenced | partial | `/health/live`, `/health/ready`, `/health/worker` exist | No alerting or uptime monitor configured; no error tracking |
| Load budgets evidenced | partial | PR #5 (local p50/p95, writes per request, WAL per request) | Staging steps 20/50/100 sessions and 30 min soaks (section B) |
| Original assets and calibration attribution | partial | `backend/data-license`; Floodlight rule forbids real athlete/league artwork | Not re-audited in this phase |
| Policy, privacy, terms, contact | blocked on founder | `docs/legal/*-DRAFT.md`, `docs/legal/legal-research-2026-12-31.md` | Lawyer review (founder decision below); published contact |
| Store review | blocked on founder | Web is the first channel (founder, 2026-12-31) | Play Console work only after native Android testing |
| No deployed demo code | partial | PR #3 (dev token only under `__DEV__`/E2E flag, `check-dist-secrets.mjs` in the staging deploy); `dev.server` and `dev.e2e_seed` refuse outside `ENVIRONMENT=local|test` | Merge #3; check the staging build once it exists |
| Release version ruleset/hash, rollback, runbook | partial | Engine versions with golden hashes (v3 to v6); `docs/staging-runbook.md` rollback section | Record release SHA, engine version and migration head per deploy |
| Support ownership, incident channels | blocked on founder | None | Founder names owner and channel |
| Migration backup | partial | Runbook: snapshot before a migration deploy; drill proves a custom-format dump restores to head | Founder confirms the Supabase backup option for the chosen plan |
| Pilot invited release, gradual rollout | blocked on founder | None | Founder approval |
| Feature kill switches tested | partial | All 12 `feature_flags` rows default false; tests pin the defaults | Toggle test on staging; no "disable new registrations" switch exists yet |
| Ads / purchase / vouchers / sponsors | blocked on founder | `ads_rewarded` default off; no purchase, voucher or sponsor code | Only if the founder enables them, with the approvals in the list above |

#### Open founder decisions (not decided here)
1. `engine_v6` on or off (balance gates pass within noise of v5; "engine v6 balance gates" section).
2. `live_matches` on for staging.
3. Purse grant value (`purse_grant`) and the trade receive cap value (`receive_cap`, 600 L per 28 days candidate) from `docs/economy-sim-report.md`.
4. Minimum age 18+ for the pilot.
5. Lawyer review of `docs/legal` (privacy notice, terms of play, legal research).
6. Screen 48: build a support/report endpoint, or ship copy that points to a contact address.
7. A paid Render worker, or keep the embedded worker on free Render.
8. Native Android testing (devices, timing) before any store launch.
