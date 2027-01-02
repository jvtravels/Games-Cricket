# Boundary — final game production handoff
Version 4 engineering plan | 30 December 2026 | Android-first, solo founder, low-cost
Update 2027-01-01 (founder): the product is now the web app (installable PWA), still in development and not launched. There is no Android or iOS app. Where this plan says "Android first" or mentions the Play Store, read it as the web app; the rest of the plan stands.
This package is an implementation brief, not a deployed production app. The frozen V3 source and evidence are bundled under reference/cricket-manager; the production repository is to be built by Claude. Do not publish the prototype server. The baseline is an original fictional strategy cricket game, not a reproduction of any existing game.

## Start in 15 minutes
1. Extract the entire ZIP into an empty directory. Keep the paths exactly as provided. Create a private Git repository for it. Do not upload credentials, real user data, signing keys or local DBs.
2. Open this directory with Claude Code (recommended, because it can edit files and run tests). If using Claude's chat website instead, upload CLAUDE.md, README_FIRST.md, docs and the relevant reference source files; execute its instructions locally yourself.
3. Use the kickoff text below. Then run Phase 0, review its output, and use one prompt per phase from docs/PHASES.md. No blind approval of production deploys, billing or secrets.
4. Work on one branch per phase. Review diffs, run tests yourself, commit on green, and keep docs/STATUS_TEMPLATE.md updated as implementation evolves. Don't ask Claude to make all 50 screens in one generation.
5. Build on actual devices, test a staging deployment, and complete the launch gates. The founder supplies branding, accounts, credentials through secure environment settings, test users and policy approvals. No new paid AI API is required to run the game.

## Copy into Claude
> Read CLAUDE.md, README_FIRST.md, docs/PRODUCTION_CONTRACT.md, docs/PHASES.md, docs/SCREEN_MATRIX.md and docs/RELEASE_GATES.md in full. Inspect the bundled reference/cricket-manager source and FINAL_BUILD_SPEC.md, run its original tests and verify reference/BASELINE_SHA256.txt. Treat reference/ as read-only. Implement Phase 0 only. Establish actual compatibility and version pins, scaffold the repository, document any blockers, run the specified checks, and produce the phase report. Do not start Phase 1, deploy, open an external account, incur costs, or rewrite the match probabilities. If there is an unresolved product conflict, flag it rather than silently inventing behavior.

## Order of authority
1. CLAUDE.md — safety, development process, and permanent constraints.
2. docs/PRODUCTION_CONTRACT.md — production decisions, explicit changes from V3, backend/API, product logic, security and cost.
3. reference/cricket-manager/FINAL_BUILD_SPEC.md — frozen game rules, empirical validation and economy.
4. docs/SCREEN_MATRIX.md — all 50 production interaction contracts (49–50 staff only).
5. docs/PHASES.md and docs/RELEASE_GATES.md — build sequence and measurable acceptance.
6. reference/cricket-manager/AUDIT_V2.md and SCREEN_SPEC.md for additional states, then earlier TECHNICAL_SPEC for context only. Never read superseded V2 constants as current.
7. Reference code is an executable oracle for unchanged rules, not a production implementation. If prose and behavior disagree, record a red test, resolve against the current contract, and document the decision.

## What is included
- CLAUDE.md: persistent AI coding instructions.
- docs/PRODUCTION_CONTRACT.md: technical fixes and exact implementation contracts.
- docs/PHASES.md: granular build order, commands, phase-by-phase prompts and checks.
- docs/SCREEN_MATRIX.md: routes, data/actions, state and acceptance for each screen.
- docs/RELEASE_GATES.md: measurable testing, ops, cost and launch criteria.
- docs/STATUS_TEMPLATE.md: update after each phase.
- reference/cricket-manager: exact previous V3 zip contents, including Python engine, calibration evidence, simulator, 30 reference tests and UI prototype.
- reference/BASELINE_SHA256.txt: frozen baseline hashes.

## Decision log for founder
Planned additions are not previously user-approved details: Android first, Singapore managed hosting, adult-only initial pilot pending policy review, default 7-day invite expiry and recruiting timeout, 18-second decision tick with toss/break windows, scheduling/recovery limits, starter rating fairness gate, reward anti-abuse caps, and budget/latency targets. These are reversible defaults; review before public launch. Ad, billing, voucher and sponsor features remain behind server flags. Coin purchases/earnings are for cosmetics only. No domain needed for managed API URL; an optional branded domain can be added later. Use original names/illustrations.
