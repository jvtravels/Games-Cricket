# Boundary V3 — validated engineering baseline and final-game development contract
30 Dec 2026 | Original fictional cricket franchise manager | Decision: proceed to production engineering, not public launch

## 1. Reproducible empirical calibration

Source: **Cricsheet** IPL JSON ball-by-ball archive, https://cricsheet.org/downloads/ipl_json.zip (downloaded for this audit), licensed under Open Data Commons Attribution 1.0 (https://cricsheet.org/license/). The derived anonymous phase aggregates, archive SHA-256, exact season inclusion counts, analysis code and license text are included. The archive itself is not bundled; no real cricketer identity, name or likeness is used in game generation. Reproduce using `python cricket_data.py /path/ipl_json.zip > cricket-baseline.json`. The source archive may change; compare SHA-256 to identify the exact source snapshot.

Filter: scheduled 20-over matches with two regular innings, excluding method-adjusted/reduced, abandoned and no-result games. Exclude Super Over deliveries. 2023: 71 eligible of 74 records; 2024: 70 of 71 archive records; 2025: 69 of 74; 2026: 71 of 74. Training set 141 matches (2023–24); unseen-season comparisons 140 (2025–26). The source may not include every scheduled game. Fit per-phase legal delivery outcome counts, extras rates, and dismissal type proportions. Rare multi-event cases, penalties, exact run-out details, and no-ball/wide run distributions remain approximated. Source data is descriptive, not causal evidence for tactical choices.

Frozen model: weighted phase-specific empirical event probabilities, fictional attribute adjustments, pressure, surface variance, batting/bowling intent, and sustained aggression risk. Training-only parameter tuning used 90000+ seeds; final simulation uses 140000–141199. Both holdout seasons' aggregates were examined for external validation, not fit objectives. Final tactical fatigue adjustment used separate synthetic paired-seed tests, then reran the held-out comparison. No exact historical match replay or real-player performance prediction is claimed.

| Metric | 2023–24 training (141) | 2025 holdout (69) | 2026 holdout (71) | V3 simulation (1,200) |
|---|---:|---:|---:|---:|
| First innings average | 186.50 | 192.29 | 195.77 | 183.10 |
| First innings SD | 34.83 | 35.81 | 36.71 | 34.62 |
| First innings wickets | 6.29 | 6.42 | 6.27 | 6.49 |
| All out | 6.38% | 8.70% | 9.86% | 8.83% |
| Chase wins | 48.23% | 50.72% | 63.38% | 52.00% |
| Powerplay RPO | 9.08 | 9.72 | 10.09 | 9.15 |
| Middle RPO | 8.62 | 9.05 | 9.27 | 8.65 |
| Death RPO | 10.83 | 11.04 | 10.75 | 10.35 |
| Sixes/match | 16.36 | 18.17 | 19.49 | 16.80 |
| Extras/match | 17.95 | 17.12 | 17.75 | 16.71 |
| 200+ first innings | 34.75% | 46.38% | 52.11% | 30.33% |

Interpretation: good agreement on training scoring and dispersion, wickets, and phase run rates; high-scoring drift in newer seasons is real and model underrepresents 200+ scores, chase rate in 2026, and extras. Freeze V3 as 2023–24-era balanced baseline, not a perfect modern IPL replica. Prior acceptance targets: mean within 5% of training, SD within 15%, phase RPO within 10%, wickets within 10%, all-out within 5 percentage points. Achieved on training comparison; holdouts not forced into target. New seasonal profiles can only be released with separate out-of-time validation and version pinning. 
Paired tactics: same 200 seed/team pairs per strategy against adaptive opponent. Always-safe 10.5% wins, balanced 37.5%, always-attack 38.0% (before fatigue and phase-boundary correction 63.5%), adaptive 45.0%. 800 runs in final contrast. This removes observed always-attack dominance for this cohort. It does not prove all policies are balanced; next beta compare phase-aware human choices, opposite side bias, role matchups, and over-window decisions.

## 2. Final game rules (v3 design decisions)
- Strategy-only T20 league; server-authoritative, 6 legal deliveries per over; 20 overs per side, 10 wickets, chase stops at target, max four overs per bowler, no consecutive overs. Score and delivery chronology are reproducible. Fictional players only.
- Match phases powerplay 1–6, middle 7–15, death 16–20; extraction and engine share the same zero-index boundaries. Shared clock; one over decision accepted before deadline; optional Impact Player changes at over boundaries. Auto policy if absent or offline.
- ICC men's T20I playing conditions Appendix F: https://images.icc-cricket.com/image/upload/prd/rz8dfczzfiwa0pwzmcs3.pdf. Apply six legal deliveries, two-wicket tie-break, second regular innings side bats first, alternating order if tied, prior dismissed batters ineligible, previous tie-break bowler ineligible. In V3 automatic nominations; game-specific replay after bounded/unplayable tie-break. Points shared on regular league tie as explicit separate game rule. Impact Player is custom (one pre-nominated substitute, at legal over boundary, cannot remove active batter, maintain wicketkeeper and bowling capacity). Not an exact IPL or ICC rulebook implementation. Rain/DLS, injuries, DRS, penalties, rare combined extras/dismissals not included in v1 public scope; must not market exhaustive rule accuracy. Free-hit ordinary dismissals suppressed (rare legal run-outs still omitted). Physical fielding restrictions are represented statistically rather than generating field positions.
- 4/6/8/10 teams; single round-robin; 2 points win, 1 tie; regular-season NRR unrounded sorting; optional playoffs. Three concurrent leagues; permanent shared franchise roster, no duplicate ownership, season finishes without reset. Private code invite. Standard match 18s/over prototype tick ~12-minute active match, not guaranteed latency.
- Starting roster 18; min 16 and max 22; XI 11, five distinct Impact nominees; keeper and five usable bowlers required by our game. Age every 364 days (deliberately slower than league cadence); training per week with potential/age cap; retirement archive and nontradable emergency academy cover. No release compensation or random paid training.
- No cricket-playing controls. No paid power. All league entries free.

## 3. Economy policy and validation
Shared economy_policy.py: welcome allocation 400 credits and 250 coins. Credits cannot be purchased, transferred directly, withdrawn, or converted into coins. Returning engaged managers earn up to 75 credits once per 28-day cycle up to a pre-grant wallet balance of 700; inactivity does not accumulate grants. First action establishes baseline; eligible strategic actions trigger future-cycle grants. Balance may exceed cap from legitimate sales. System lot budget per 28 days uses recent activity, available squad slots, prior net credit flows; releases in weekly batches on server. Min reserve 40 for system sale; player seller chooses legal reserve, 5% sale fee, max bid escrow, slot reservation, no duplicate ownership or settlement.
Coins from match and league rewards; cosmetic inventory only. Fixed catalogue plus two new fixed-price cosmetic IDs per 84-day quarter; no paid random loot, no advantage. Actual ads, billing, taxes, sponsorship and third-party vouchers are off. Partner rewards require legal/store review and cannot depend on paid participation. Public game launch must wait for verified receipt handling and reviewed terms if external rewards enabled.
 
Role-aware simulation: 5 scenarios x 5 seeds x 1,000 clubs x 52 weeks = 25,000 simulated club-years. Roster counts 16–22, keeper and bowlers preserved, unique player IDs and player count conservation, nonnegative and reconciled dual ledgers. Actual role mix and slot limits; fictional demand rules and no empirical purchase/manager behaviour. System auctions use sampled buyer valuations; real-time escrow/concurrency separately tested in backend. Churn 1.5% per four weeks normal, 8% high; reactivation 8%; release probability .55 or .15; cosmetic spending chance .30/.10/0. Reward counts and agent willingness are assumptions, not business forecast.
 
| Scenario | Avg ending credits | Transactions/year | Active clubs >=100 credits | Full squads | Dormant credit share | Median Coins |
|---|---:|---:|---:|---:|---:|---:|
| Normal | 479,842 | 7,882 | 97.6% | 19.9% | 10.5% | 952 |
| High churn | 444,913 | 6,679 | 96.1% | 16.4% | 41.3% | 761 |
| Low cosmetic spending | 480,659 | 7,908 | 97.6% | 21.2% | 10.2% | 2,003 |
| No cosmetic spending | 483,580 | 7,880 | 97.7% | 19.7% | 10.0% | 2,540 |
| Low player release | 557,295 | 6,748 | 99.8% | 75.8% | 9.0% | 956 |

Normal inflation ~20% from 400,000 starting credits; improved vs V2 scalar adaptive +39%. Comparison models differ; not controlled causal attribution. All scenarios reconciled. Low-release saturation, high churn and cosmetic accumulation remain risks. The UI now guides full squads to sell/release; do not force sales. Live policy caps issuance and supply but does not guarantee equilibrium. Monitor weekly: active affordability >=85%, full roster <40% of active clubs, credit price changes within 20% per cycle, top-decile share <=25%, dormancy separated from active liquidity, repeat transfers flagged. Exceeding guardrail triggers controlled review, not automatic currency removal. Add actual cohort retention, ad willingness and IAP tests before forecasting business outcomes.

## 4. Backend and engineering evidence
Local reference: Python + SQLite, loopback only. Optional required-auth mode: provision test manager password via CLI, scrypt hash/salt, hashed random 24h session token, sign-in throttling, token-derived user rather than client demo header, demo-only mutations and developer economy endpoint refused. No public signup, account recovery, MFA, TLS, external IAM, attack-surface audit or privacy workflow completed. Do not expose server publicly.
- Request keys scoped to manager, fingerprint path+payload, required for mutation, client retry reuses same key on transport failure. Duplicate credits/ownership prevented by transactional settlement.
- Separate read/write transactions, server time, command sequence/deadline, isolated job retry/backoff with durable error records. Match origins + command journal + checksum per over; exact replay verified before and after backup. Failed tie-break snapshots archived, scheduled replay. Engine upgrades require pinning the engine version to active fixtures in production; fresh DB for V3.
- 1,000 contending local DB operations across 16 threads (950 bids and 50 settlement requests; expected conflicting bids rejected), one purchase ledger row, reconciled accounts. NOT 1,000 concurrent remote players or production capacity guarantee.
- SQLite online backup/restore drill verified database integrity, foreign keys, balances, escrow, squad cap and exact match replay. Use recovery.py with fresh backup paths.
- Repeated peer transfers flagged (not automatic bans). Production must add risk review, rate limits across nodes, managed auth, authorization penetration tests, encrypted transport/storage, observability, durable queue/outbox, migrations and recovery exercises. Move to PostgreSQL and authenticated websocket streams; do not prematurely split microservices.

## 5. Final screen and product acceptance
Retain SCREEN_SPEC.md and all 50 acceptance rows from AUDIT_V2.md. V3 supersedes V2 rules, currencies and statistical claims. UI local interactive sections now also include sign-in in required-auth mode, authenticated request handling, same-payload retry, full-squad guidance, fatigue explanation and hidden demo controls. Actual mobile visual review, accessibility certification and all native screens remain final-game work. Match and auction are the first build priority, not monetization.
 
## 6. Build sequence and release gates
1. Production core: implement versioned domain models and migrations, managed authentication, event feed, worker reliability, permissions; port calibrated outcome engine and shared policy without changing parameters. Critical acceptance: deterministic replay across process restart, no cross-account modification, no stale command, no double settlement.
2. Player-facing vertical slice: onboarding, squad/lineup, global auction, league scheduling, live match and offline strategy, match result; real-device tests including controlled network loss.
3. Lifecycle: full 50 screen flows, private invite expiry/deep links, archive, notifications, help and moderation, career stats. Validate multi-league calendars, churn/multi-account behaviour and accessibility.
4. Closed beta: compare tactical outcome advantage, 7/30 day retention, auction completion and currency guardrails. Fix high-churn and low-release risks based on data. Version any model/economy changes; no hidden live nerfs.
5. Production gate: staging load/latency and crash/backup drills on deployed architecture, threat model and independent review, legal and privacy signoff. Payment/ad platform verification and sponsor/voucher approval only when enabling monetization.

STATUS: engineering baseline frozen; functional prototype improved with actual data and repeatable tests. Full release certification not achieved, no claim of 10/10. 
