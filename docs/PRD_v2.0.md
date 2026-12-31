# BOUNDARY — Master Product Requirements Document
## Version 2.0 | 31 December 2026

**Product:** Original multiplayer cricket franchise management strategy game  
**Positioning:** Own the team. Master the auction. Outthink your rivals.  
**Platforms:** Portrait-first mobile web, responsive desktop web, native mobile distribution after readiness review  
**Audience:** Product owner, game design, UI/UX, engineering, QA, live operations and Claude implementation team  
**Document status:** Complete consolidated product specification for review; not evidence of a completed or validated public game.  
**Supersedes:** BOUNDARY PRD v1.0 for product scope; V3 remains the engineering baseline except where explicit requirements or approved versioned changes supersede it.

---

## 1. Executive direction

BOUNDARY is a persistent, strategy-only cricket management game. A manager creates one permanent fictional franchise, recruits unique fictional cricketers through a shared live auction market, develops players over their careers, manages resources, prepares tactical playbooks and competes against other managers in simulated T20 matches. The franchise outlives individual leagues, seasons and players.

Unlike a batting minigame, prediction game or duplicate-card collection, the decisions are recruitment value, squad composition, player growth, opposition analysis and cricket tactics. A manager should be able to make a valuable decision in minutes, enjoy a full match when available, and have a competitive offline plan when unavailable. Equal starting resources, an earned competitive economy and noncompetitive monetization are fundamental.

### 1.1 Product pillars

| Pillar | Player promise | Product mechanism |
|---|---|---|
| Live social market | Win a good recruitment decision, not merely the richest bid | Real-time proxy auctions, comparison, budget/role fit, watchlists, price intelligence |
| Market Intelligence | Find undervalued talent | Comparable sales, uncertainty, replacements, shortlist, scouting and transfer review |
| Player Careers | Build a team with a story | Age, potential, training, form, fitness, experience, mentors, retirements, historical identities |
| Tactical Playbooks | Outthink rather than outspend | Phase-aware conditional strategies, legal XI, bowling allocation, live actions, offline fallback |
| Match Intelligence | Understand why a result happened | Event-based scorecards, turning points, performance context, next actions |
| Flexible Competitions | Play on your schedule | Unlimited custom league membership, friend leagues, per-league fixtures, later ranked divisions |
| Franchise Legacy | Own a club for years | Manager identity, reputation, trophies, records, rivalries, customization, supporter identity |

**Success hypothesis:** Better decisions improve long-run probability of success; more spending or mandatory attendance must not. More features alone do not make BOUNDARY superior to another game. Test task comprehension, strategic lift, market health, retention and fairness before making that claim.

### 1.2 Scope boundaries

Fictional athlete and team identities; original art or authorized assets only. Strategy-only cricket, no manual batting/bowling minigame, real-player prediction, cash wagering, real-value competitive prizes, purchased competitive currency, conversion/withdrawals, paid power, random paid player packs, or copied competitor screens/assets. No debt/salary traps, paywalls for basic strategic tools, or forced advertisements during meaningful actions. Rain/DLS, injury simulation, DRS, penalties, full field-position physics and rare dismissal/extras combinations are outside the first version. Label the game rules honestly.

## 2. Authority, approvals and release priorities

### 2.1 Status convention (applies to every requirement)

- **C** = confirmed user direction, or a retained product decision explicitly identified as such.
- **B** = V3 reference rule/function; preserve until tested, versioned replacement. Presence in code is not production readiness.
- **R** = recommended default or scope derived from the audit; owner acceptance required before changing the product.
- **G** = gated; may be designed/tested behind a flag, but not publicly enabled until listed approval/evidence.
- **L** = later expansion; scoped now, implemented only by separate roadmap approval.
- Priority **P0** reliable core/closed test; **P1** public candidate and signature differentiators; **P2** competitive depth; **P3** franchise/social depth; **P4** advanced economy. Any G at P0/P1 is a launch blocker for that feature, not permission to silently change a rule.

### 2.2 Locked user directives

| ID | Status | Decision |
|---|---|---|
| D-01 | C | One persistent franchise; cricket management, auctions and simulated matches. |
| D-02 | C | Custom league memberships have no personal cap. Team capacity per competition remains meaningful. |
| D-03 | C/G | League joining fee required; amount, currency, refund and settlement implementation are approval gates. Fee is in-game only under this PRD's recommended fair economy. |
| D-04 | C | Leagues hub contains league cards/discovery, NOT upcoming fixture lists. Fixtures inside each league; Home may show next/live match. |
| D-05 | C | Five tabs: HOME, MARKET, SQUAD, LEAGUES, CLUB; no global header on Leagues or Club. |
| D-06 | C | Approved midnight navy/cyan/silver/gold dimensional sports art direction. |
| D-07 | B/C | No paid competitive power; competitive credits earn-only; cosmetics separate. Free-to-play access; entry fees cannot create compulsory real-world purchases. |
| D-08 | R/G | Ranked standardized campaign separate from unlimited custom leagues. No new personal custom-league cap or hidden cap disguised as progression. |

**Conflict rule:** D-02 to D-05 supersede V3's three-membership cap, free entry and previous visual layout. The V3 code currently enforces the old cap/free entry; do not claim otherwise. Remove the cap only together with scheduler, fee and regression changes. In all other cases, retain baseline invariants. Decisions unresolved in §18 must not be invented by the implementation team.

### 2.3 Release plan

| Stage | Scope | Exit evidence |
|---|---|---|
| P0 | Account, onboarding, roster, release, auction/escrow, training/ageing, legal match, simple saved plan, league lifecycle, wallet, basic history and core screens | Deterministic replay, transaction correctness, auth, actionable mobile flow |
| P1 | Market fit & comparison, explainable valuation, conditional playbook, full match analysis, unlimited fee leagues, accessible profile/legacy, notifications/recovery, cosmetics | Policy approval, credible tactics, usable core, fee/scheduling stress, security/release gates |
| P2 | Scouting and career depth, form/fitness/experience, captaincy, ranked, reputation, friend/friendly flows, advanced analytics | Balanced effects, anti-farming, population/retention evidence |
| P3 | Academy, mentorship, supporter progression, hall of fame, stadium/pitch variant, alliances/community cups | Social safety, stable supply and tested product demand |
| P4 | Optional salaries/contracts, ticket and sponsor economy, international representative competition | Joint economic simulation, competition integrity, cost and policy review |

All P0/P1 systems form the intended minimum public experience. Restricted test environments may use the old cap/free competition for baseline regressions, clearly labeled; not the promised public game. P2–P4 are not deleted. No expansion should delay validation of the central game loop.

## 3. Audiences, experience and progress

Casual fan (short useful sessions, presets), competitive strategist (conditional plans/matchups), market-focused manager (value/history and scouting), franchise builder (ownership and careers), friends (private leagues), returning manager (recovery without paying). Use progressive disclosure: summary → comparison or details → advanced control.

| Requirement | State/priority | Contract and acceptance |
|---|---|---|
| GX-01 | C/P0 | First play: create club → inspect balanced starter squad/wallet → select legal XI or explicit recommended XI → disclosed AI tutorial → first meaningful market or competition task. Skip/resume; no tutorial farming or fake multiplayer victory. |
| GX-02 | R/P1 | First-day effort: understand max bid/escrow, compare a target, prepare a match and preview a league fee. No mandatory real spend or timed-login streak. |
| GX-03 | R/P1 | Daily useful action: upcoming/live match, expiring bid, available training, squad role shortage, activity receipt. If nothing is urgent, show discover/recruit/practice or historical review; no false danger. |
| GX-04 | R/P1 | Weekly: skill training, evaluate current lineup and market, prepare future fixtures. Weekly eligibility/countdown uses server time, no missed-week compounding. |
| GX-05 | R/P1 | Seasonal: set optional personal targets (position, train youth, maintain budget), review progress; objectives do not penalize inactivity or grant extra competitive power. |
| GX-06 | R/P2 | Manager XP/reputation: meaningful verified actions, milestones and distinct opponents; zero points for raw repeated clicks, no points from purchases. One-time milestones once, recurring achievements capped. Readable progress; basic analysis remains accessible to everyone. |
| GX-07 | R/P2 | Reputation unlocks original cosmetics, profile distinctions and recognition only; never better athletes, hidden tactic advantages, priority bids or preferential ranked placement. Separate manager level, competitive rank, club record and wallet. |
| GX-08 | R/P1 | Returning manager: summarize changes since last visit, recover account, refresh eligible XI, earned grant if eligible and upcoming actionable match; retain roster/history and avoid retroactive punishment. |
| GX-09 | R/P1 | Support different playstyles with same rules: youth, veterans, budget recruitment, specialist tactics. No fixed classes, no universal winning attribute or compulsory churn. |

Illustrative user journey: discover a 20-year-old spinner, compare with own player, reserve a maximum bid, win or receive reservation back, set development focus, select matchup-specific bowling plan, play/view simulated match, learn from middle-over performance, update plan. Losing a bid or match still yields useful information.

## 4. Authoritative rule and parameter catalogue

The following is the canonical starting contract; each numerical change needs version, simulation/regression evidence, effective time and migration treatment. CR and Coins are integer units. Times derive from authoritative UTC server timestamps, displayed local. Day/week boundaries for training/grants follow existing epoch-based policy unless a new standardized UTC boundary is approved.

| Rule ID | Status | Baseline or proposed rule |
|---|---|---|
| R-01 | B | Welcome 400 CR + 250 Club Coins; 18-player balanced starter allocation. |
| R-02 | B | Current starter role mix: 2 Opener, 1 Anchor, 1 Middle order, 1 Finisher, 2 Wicketkeeper, 3 All-rounder, 5 Fast bowler, 3 Spinner. Initial generated rating 64–80, age 18–34, potential min(99, rating+2–16), retirement 35–41, role-dependent attribute generation. |
| R-03 | B | Roster 16–22; XI 11 distinct, 5 distinct Impact nominees outside XI; at least 1 keeper and 5 usable bowlers in XI. Academy emergency cover nontradable. |
| R-04 | B | Peer auction 2 hours; periodic system feeder 24 hours (initial seeded demo lots differ; not production rule). Reserve peer 10–1,000 CR; feeder minimum 40 CR. |
| R-05 | B | Maximum bid integer 1–10,000 CR; first bid ≥ reserve. Subsequent challenger ≥ current price +5. Current leader can raise their maximum; never decrease. Equal max priority by earliest recorded current maximum then immutable sequence. Public price = min(highest max, max(reserve, second-highest max+5)); one bidder pays reserve. |
| R-06 | B | In last 30 seconds, valid bid extends deadline to at least now+30s, cap original +120s. Server-time expiry, no late mutation. |
| R-07 | B | Leading max and one free squad slot reserved; outbid/expired/cancel releases; final debit price only. Peer seller receives price − round(price×.05), prototype Python ties-to-even integer rounding; preserve exact rule or version explicit change. System sale burns price. |
| R-08 | B | Pending settlement if active match lock; cancel after auction-end +2,700s if still locked. Revalidate ownership, roster/role and capacity; do not transfer on failure. |
| R-09 | B | No release compensation; cannot release listed/locked player or invalidate minimum roster/legal lineup. Historical ID retained, no recreation. |
| R-10 | B | Training: 1 selection per player per epoch week; age gain 120 (≤21), 100 (22–25), 80 (26–29), 55 (30–32), 35 (33–35), 15 (>35) XP; threshold 60 (<60), 100 (60–69), 150 (70–79), 225 (80–89), 350 (≥90). Skill must not exceed potential; growth cap 4 points per player across skills per 4-week cycle. |
| R-11 | B/G | Age once per 364 real days. Power/fielding −1 yearly from 30; fast-bowler bowling −1 from 30; batting −1 from 34 (bounded nonnegative); retirement by generated age. Defer age processing while listed or live-locked under V3; new cadence gated. |
| R-12 | B | CR grant once per eligible 28-day cycle: max(0,min(75,700−total CR)); first qualifying action establishes baseline, no accumulated missed grants. Sales may exceed 700. No purchasable CR. |
| R-13 | B | Supply budget over 28 days: base fraction .45 adjusted by prior net issuance, bounded .15–.65; quota limited to active population, 60% of available slots and free slots (integer rounding/minimum 1 when eligible); weekly tranches, max 8 per feeder invocation, role rotation. Exact reference economy_policy.py and server.py. |
| R-14 | B | T20 120 legal balls, 10 wickets, chase ends at target, 6 legal balls/over, ≤24 legal deliveries/bowler, no consecutive overs; phases 1–6, 7–15, 16–20. |
| R-15 | B | Over-boundary decisions; one effective command per side per window, latest valid revision before deadline under V3; 18s/over prototype, not a production promise. One optional Impact substitution per team legal boundary. |
| R-16 | B | 4/6/8/10 teams; round robin once per pair, 1/2/3/7 rounds per week; 2 win, 1 tie, 0 loss. Table points > full-precision NRR > wins > stable internal ID (baseline final fallback; product review before ranked). |
| R-17 | B | Playoffs optional: 4 teams top two final; 6/8/10 top four, 1v4 & 2v3 then final. Regular ties share points; knockout bounded Super Over, fallback replay. |
| R-18 | C/G | Unlimited custom membership. Proposed fee pilot 5/10/15 CR with 10 CR default only after affordability approval. No prize pool or actual purchase of competitive access. |
| R-19 | B | Match Coins: win 30, loss 15, tie 20; first 2 rewards per rolling 24h and 10 per rolling 7 days. Each fixture/club once. |
| R-20 | B/G | League rank rewards Coins: 4: 250/125/75/50; 6: 375/185/110/75/50/50; 8: 500/250/150/100/50/50/50/50; 10: 500/250/150/100/50/50/50/50/50/50. Champion, runner then remaining table order. Existing uncapped league issuance must be rebalanced for unlimited participation; proposed cap at §11. |
| R-21 | B | Base cosmetics: jersey 250, crest 200, profile 400, match theme 500, stadium 800 Coins. Two distinct fixed-price items/84-day catalogue quarter (jersey 350, match theme 650). No duplicates/power effects. |
| R-22 | R/G | Confirm starter resale rule. Current code comment mentions 4 weeks but no enforced lock; recommended launch pilot restrict sale of starter allocations for 28 days only if liquidity/abuse tests support it, keep legal release recovery and disclose expiry. Do not call it implemented. |
| R-23 | R/G | Career speed candidate 8–12 weeks/game-year vs 364-day baseline. No change until development, retirement and supply validated. |
| R-24 | B | V3 auto toss uses generated pitch balanced/pace/spin; spin toss winner bats first, otherwise fields. Optional player choice is new and needs engine/version treatment. |

## 5. Identity, onboarding and manager progression

| ID | State/priority | Requirement + acceptance |
|---|---|---|
| ID-01 | C/P0 | One permanent franchise per verified manager, immutable ID. Create original name, city optional, crest/jersey template. Name checked for length, duplicate policy and moderation; retry returns same franchise. Rename preserves all history. |
| ID-02 | B/P0 | Generate balanced starters once; no rerolls/repeated welcome grants. Persist player IDs and seed under server control. Allocation includes legal XI and role explanation. |
| ID-03 | R/P0 | Welcome/guest and verified sign-in; guest practice only until linked verified ownership. Account linking merges only authorized guest progress without duplicate awards. Expired code, duplicate account, recovery, network and rate-limit paths clear. |
| ID-04 | R/P0 | Consent, age eligibility, appropriate privacy defaults, supported language, local timezone and account controls. No public sensitive data or unnecessary location. |
| ID-05 | C/P0 | Manager profile distinct from franchise: display name/avatar optional, chosen region, public achievements. Owner sees account and wallet; visitors see public data only. |
| ID-06 | R/P1 | Recovery verifies identity, restores club/inventory/ledger, revokes compromised sessions, supports lost device and account settings. No cross-account credential/data exposure. |
| ID-07 | R/P1 | Data export/delete request; deletion workflow confirms active competition/transfer impact, preserves necessary anonymized historical accounting and immutable results, revokes sessions and prevents duplicate grants. Retention policy requires review. |
| ID-08 | R/P2 | XP, reputation and achievements using GX-06/07. Public progress explanation, no purchased progression or forced attendance. Proposed first beta: milestone-based levels, recurring achievements once per 28-day period; thresholds owner-approved before activation. |

## 6. Player market, scouting and Market Intelligence

### 6.1 Market experience

| ID | State/priority | Requirement + acceptance |
|---|---|---|
| MK-01 | C/P0 | Live shared market with one listing per unique player, one permanent ownership record. Search names; role, age, rating, potential estimate, price, time, style where available; sort closing soon, price, age, rating and fit. Filters survive refresh; pagination consistent. |
| MK-02 | R/P1 | Market dashboard: closing soon, watched, suitable roles and market trends. Recommendations use roster needs/affordability, not paid placement or fictitious demand. Show meaningful empty/loading/stale states. |
| MK-03 | C/P0 | Player details: identity, public skills/rating, role, age, disclosed potential, form/fitness when enabled, ownership/listing type, reserve/current bid, countdown, min next bid, available CR and slot status. Closed detail read-only with historical receipt. |
| MK-04 | R/P1 | Compare 2–3 players and selected own replacement using identical scales; show differences, age, roles, price and availability. Per-role attribute interpretation; no disguised guaranteed grade. |
| MK-05 | R/P1 | Squad fit: role gap first, legal XI/bench depth, phase needs, age/development, budget and relative strength. Explain top 2–3 reasons, possibility of weaknesses; compare against replacement. Rules use only available public/own data; no hidden future outcomes. |
| MK-06 | R/P1 | Fair value range and confidence: comparable completed non-flagged sales for role, rating/age/potential band and recent period; show count/window. Initial proposal median and interquartile range, require ≥10 comparables or label insufficient confidence; no prediction guarantees or manipulation by asking prices. A versioned estimator can use broader segment only with label. |
| MK-07 | R/P1 | Price/transfer history: player prior sales, comparable trends, current vs final price, own net fee. Unavailable when no actual history. Historical attributes/snapshot and currency remain accurate after training/retirement. |
| MK-08 | C/P0 | Confirmation contains private max, incremental reserved amount, public price, realistic max exposure, available funds after hold, slot reservation and binding terms. User chooses maximum (not immediate payment). Idempotent submit. |
| MK-09 | B/P0 | Proxy price and extension per R-04–08. No own-player bid; reject invalid max, insufficient unreserved funds/slot, stale expiry. A losing bidder's max is not public. |
| MK-10 | B/P0 | Atomic final ownership/ledger settlement. Recheck seller, buyer, live locks, role balance and all distinct reservations. No second ownership, negative balances or double rewards. Pending state explains delay; after bounded cancellation release hold. |
| MK-11 | R/P1 | My Bids shows leading/outbid/won/lost/expired/cancelled; watchlist persistent with saved filters and configurable alerts. Do not expose others' maxima or identities beyond permitted public display. |
| MK-12 | B/P0 | Sell owned player: reserve input, estimated net, list duration, eligibility and active lock warnings. Validate remaining roster after all outstanding sales (not only one), prevent double listing and nontradable sale. |
| MK-13 | R/G/P1 | Seller may cancel an unbid, open listing if policy approved; no unilateral cancel after any binding bid. Admin cancellation only audited reason and full reservation release. No stealth price edits. |
| MK-14 | B/P0 | Permanent release distinct from sale: irreversible confirmation with name, no compensation, reject listed/live-locked or invalid remaining roster. Full squads guided to sale/release (not forced). Keep historical record. |
| MK-15 | R/P1 | Transfer receipt: immutable transfer ID, player snapshot, buyer/seller allowed display, gross, fee/net, debit and reservation release; direct link to owned or historical profile. Reconcile against ledger. |
| MK-16 | R/P1 | Detailed transfer review: cost and time held, attribute change, appearances and contributions while owned, actual sale net if sold; no hypothetical profit unless clearly estimated. |
| MK-17 | B/R/P1 | Managed system supply via R-13, disclosed system seller and authentic bids only. Never simulate other human bids or scarcity. Monitor by role and age; version policy before change. Fraud flags are review signals, not public accusations. |
| MK-18 | R/P1 | Real-time auction atmosphere: recent public price/time activity, outbid notices, accessible countdown, low-motion mode. Social activity is factual; private max/strategy never leaks. Do not require chat or live attendance to bid. |
| MK-19 | R/G/P2 | Hidden-talent scouting: limited periodic offers, disclosed exact current skills where appropriate, potential range/uncertainty, role/age, cost, expiry and accept/decline. Actual ceiling server-private until approved revelation milestones; distinguish range from established veteran rating. No pay-to-reveal, no repeated reroll. |
| MK-20 | R/G/P2 | Scouting shortlist and offers integrate with controlled supply, credit ledger and free-slot reserves; decline/expiry does not charge unless a disclosed approved scouting fee applies. Duplicate acceptance forbidden. Test player value and rookie affordability. |

### 6.2 Auction state machine

OPEN (unbid/leading) → EXPIRED (no bid), PENDING_LOCK (winner, awaiting unlock), SOLD (atomic), or CANCELLED (policy failure). CLOSED states immutable, corrections via append-only remedy. Bid submitted → accepted (leading/outbid) or rejected; a network timeout is UNKNOWN until request-key replay. Existing leading reservation remains until transaction changes it.

Example: reserve 40; A max 80 → price 40, A reserves 80+slot; B max 60 → A leads 65, B reserves nothing after response; C max 100 → C leads 85, reserve 100 and slot; A released; close C pays 85 and unused 15 released, seller net according to rounding. If C cannot legally acquire at close, cancel and release, not charge a runner-up without an approved alternate contract.

Budget planner shows total, auction hold, league hold and available; never counts optimistic resale proceeds. Player slot planning = owned + leading bid holds + other approved incoming holds. A separate player sale may not make an invalid XI even if incoming deal is expected.

## 7. Squad, player model and career development

### 7.1 Player and squad

| ID | State/priority | Requirement + acceptance |
|---|---|---|
| SQ-01 | B/P0 | Roster 16–22 and role groups; show counts, available vs noneligible, availability reason, skills, age, growth and role badge. Filter/sort role, age/rating and development. |
| SQ-02 | R/P1 | Squad health: role coverage, depth behind XI, reliable keeper/bowlers, upcoming retirement or training eligibility; actionable market links. Recommendation isn't forced. |
| SQ-03 | B/P0 | XI + five distinct nominees. Validity per R-03, server prevents duplicates, nonowned/noneligible entries, missing keeper or fewer than five usable bowlers. Save version and timestamp; fallback legal XI if changes invalidate plan. |
| SQ-04 | B/P0 | Ordered batting XI via drag/drop and accessible move buttons; show role order and unsaved state; verify exact IDs; no duplicate. |
| SQ-05 | R/P1 | Default XI and playbook plus competition-specific override, editable and duplicable. Pre-match snapshot resolves override → default → validated fallback. A saved future lineup never changes an active snapshot. |
| SQ-06 | R/P1 | Recommended XI compares skills, legal bowling capacity and role, conditions/opponent where known; explain tradeoffs and allow edit. Never select an invalid or sold player. |
| SQ-07 | R/G/P2 | Explicit captain/vice and primary/backup keeper selection. Selection legal, replacement rules and effects explained. No gameplay claim until bounded effects calibrated; keeper role already required. |
| SQ-08 | R/P1 | Bowling allocation: specialist phase notes, reserve quota for death, feasibility preview. Eligible rotation constrained by remaining quota and no consecutive over; do not permit impossible plans. |
| SQ-09 | B/P0 | Availability: owned, listed, pending transfer, retired/released, emergency nontradable, locked fixture; distinguish future eligibility vs existing snapshot. No hidden duplicates. |
| SQ-10 | B/P0 | Release and retirement recovery. On involuntary invalid roster create only minimum nontradable safety cover needed to restore legal XI/bench; verify role/slot; no sale/extra grants/recruit farming. Escalate impossible state to support. |

### 7.2 Attributes and information integrity

| Category | Baseline | Revised requirement |
|---|---|---|
| Identity | Unique ID, fictional name, role, age | Optional fictional origin, batting hand/style, bowling style; introduce only with reliable generation and calibrated consequence (P2) |
| Skills | batting, bowling, fielding, pace/spin handling, power, accuracy, composure 0–99 | Role-specific explanation of relevant metrics; no redundant uncalibrated scores |
| Rating | batting for specialist non-bowler; bowling for bowler; average for all-rounder on recalculation | Expose role-normalized definition, not absolute guarantee of performance; test initial generation/recalculation consistency |
| Potential | exact ceiling exists in V3 | P2 hidden prospects receive estimates; migrations preserve already-disclosed facts |
| Form | static field in V3 | bounded recent performance signal distinct from skill; test small sample/role/opponent adjustment |
| Fitness | not persistent V3 | bounded competition-local readiness; no paid restoration or global punishment from joining |
| Experience | not persistent V3 | separate appearances from bounded progression; avoid farming |
| Career | current player data, retired archive | match/season/franchise splits, awards, training, transfers; immutable player identity across owners |

### 7.3 Career and development requirements

| ID | State/priority | Requirement + acceptance |
|---|---|---|
| PC-01 | B/P0 | Weekly training per R-10. Choose one of batting, bowling, fielding, power, accuracy, spin handling, pace handling, composure. Display focus, current XP/threshold, potential/growth cap, next eligibility and no-op vs improvement. |
| PC-02 | B/R/P0 | Server idempotent by player/week even on transfer; ownership check at commit. Training while live applies to future snapshot only. No missed-week backfill or paid speed. If cap reached, warn before confirmation; approve whether consume week on no-op (current code does). |
| PC-03 | B/P0 | Age/decline/retire according to R-11. Age catch-up idempotent, skip locked/listed until safe. Show upcoming eligibility and age curve without promising exact retirement date if intended hidden. Archive with last snapshot and correct ownership. |
| PC-04 | R/G/P2 | Shorter aging candidate, not tied to number of leagues played. Compare ≥3 age cadences (364d, 84d, 56d), meaningful veteran tradeoff, retirement and buy/sell availability across cohorts. |
| PC-05 | R/G/P2 | Form measured from recent eligible performance relative to expected role baseline, recency-weighted, insufficient sample neutral, bounded and decays toward neutral. Candidate last 5 qualifying matches, normalized per competition and common account sampling budget. No effect until paired-seed test. |
| PC-06 | R/G/P2 | Fitness/workload per competition, based on recent actual participation and recovery; no destructive global injury/fatigue multiplied by league count. Offline plan/rest/rotation decisions; baseline neutral until calibrated. Keep within-match sustained aggression fatigue separate. |
| PC-07 | R/G/P2 | Experience: career appearances visible, effect limited by approved account/player window and capped growth. No transfer reset; friend/practice no farming. Candidate XP accrual first eligible 2 matches/day, 10/week with one global per-player cap; exact effect approval D15. |
| PC-08 | R/G/P3 | Academy mentorship with one veteran/youth pairing per cycle candidate; role compatibility, bounded development, no extra growth beyond global cap, no paid boosts; cannot mentor nonowned/retired players. If transfer occurs pairing ends next safe event. |
| PC-09 | R/G/P3 | Youth academy intake controlled with system supply; no free limitless saleable players; candidate one offer/28-day cycle, capacity and cost disclosed, guaranteed valid unique generated ID. Emergency cover separate, never tradable. |
| PC-10 | R/P1 | Career statistics: appearances, runs/balls, average (runs/dismissals), SR (runs×100/balls faced), boundaries, wickets, legal deliveries, bowling economy (runs charged×6/balls), bowling average (runs charged/wickets), best innings/figures; denominator zero displays dash. Include season/club splits and match detail. Only valid event fields; catch/keeping stats absent until generated. |
| PC-11 | R/P2 | Player retirement notice, records, awards, Hall-of-Fame eligibility; release/retirement/profile deep links read-only and cannot bid/train. Preserve data as recorded, not reconstructed with later rating formula. |

## 8. Match preparation, Tactical Playbooks and simulation

### 8.1 Match lifecycle

SCHEDULED → PREPARATION → LOCKED (eligible roster, approved per-fixture XI, roles, plan, pitch and engine/policy versions snapshotted) → TOSS → INNINGS 1 → INNINGS BREAK → INNINGS 2 → RESULT or TIEBREAK → FINAL/REPLAY REQUIRED. Existing V3 starts directly live with auto toss/innings switch; new bounded lobby/toss/break stages are R/G, not existing features. No unilateral pause, no user-dependent completion, no retroactive tactical application. A replay is a new attempt linked to the same fixture; archived attempted results do not award points/coins.

| ID | State/priority | Requirement + acceptance |
|---|---|---|
| MT-01 | R/P1 | Pre-match report: expected opponent roles/form (sample count and freshness), public past games, venue/pitch (balanced/pace/spin in V3), lineup and legal bowling coverage. No leakage of private lineup before its disclosure or playbook/seed. Unknown conditions explicit. |
| MT-02 | R/G/P1 | Preparation deadline candidate 60s before fixed kickoff, with editable future lineup until lock. Baseline locks at start. Show local time, lock time, saved vs effective plan and fallback reason. If missing/invalid, legal XI selected; never invent eligible ownership. |
| MT-03 | B/R/P1 | Toss generated once by server; baseline R-24 auto. Proposed 15s bounded choose bat/field window for winner, otherwise saved preference or same calibrated auto; never reroll toss, never force attendance. Both see result. |
| MT-04 | B/P0 | Match centre: pinned score/wkts, legal overs and balls, target, current/required rate, batters/bowler, last balls and phase. Server-confirmed decision deadline, pending vs effective state, legal choices, no interruption by store/ad. |
| MT-05 | B/P0 | Batting choices safe/balanced/attack/adaptive; next batter preference only when eligible and at supported window. Show tradeoff, no claim of guaranteed outcome. |
| MT-06 | B/P0 | Bowling choices balanced/attack/defend/adaptive; choose feasible bowler with legal remaining quota and no consecutive overs. Remaining rotations must be feasible. Rejected command leaves state unchanged. |
| MT-07 | B/P0 | Impact once/team: pre-nominated eligible bench member swaps one XI at legal over boundary, not active batter, keeper and bowling capacity remain, no extra wicket/batter from already dismissed slot; clarify outgoing player's prior statistics remain. Adaptive Impact opt-in uses same legality. |
| MT-08 | R/G/P1 | Innings break candidate 20s shared window; show score/target, strategic implications, update second-innings plan only if timely; default if no action. No unilateral wait. |
| MT-09 | B/R/P0 | Offline resolution always valid. Same action vocabulary, information available at the deadline, legal constraints and simulation probability rules for live/offline; offline coach not omniscient. Valid command revisions before deadline; one effective command, latest valid sequence; rejected revision does not erase last valid. |
| MT-10 | B/P0 | Reconnect retrieves authorized snapshot, ordered new events and queued command; stale sequence/deadline rejects. No animation/input can change authoritative state. If response unknown, fetch same request receipt. |
| MT-11 | B/P0 | End innings at 120 legal balls, 10 wickets or successful chase; wides/no-balls not legal balls; free-hit suppress ordinary dismissal under simplified V3; byes/leg byes and extras reconcile; disclose excluded rare rules. |
| MT-12 | B/P0 | Tie in regular season shares points. Playoff tie-break per §8.3. Failed/invalid match attempt archived and controlled replay/reschedule; never declare fabricated winner or issue duplicate rewards. |
| MT-13 | R/P1 | Live ball stream ordered and reconnectable from over authority; deliver an over's computed events at safe pace without giving clients hidden future data. Result immutability, checksum and version pinning across worker recovery. |
| MT-14 | R/P1 | Scorecard and review per §9; result displays margin, winning team or tie, actual reward eligibility, league link/next task and archived replay. |
| MT-15 | R/P2 | Friendlies and practice: disclosed AI or consenting human opponent, no ranked impact, no competitive currency/XP farming, no fixture conflict imposed on official schedules; leave/cancel clearly. |
| MT-16 | R/G/P2 | Phase-specific batter/bowler matchup and leadership/form/fitness effects only after calibration. No direct skill-point purchases or hidden difficulty by commercial spend. |

### 8.2 Tactical Playbook contract

Purpose: a manager can choose a simple plan in seconds or build a reusable conditional strategy. Stored playbooks have owner, immutable version, name, default innings/phase intent, bowler preferences, priority list and fallback, optional per-league override. A pre-match preview shows conflicts and examples, not predicted guaranteed wins.

| ID | Status/priority | Contract and acceptance |
|---|---|---|
| TP-01 | B/P0 | Presets: Balanced, Adaptive, Aggressive, Conservative, each normalized to legal engine intents and automatic/opt-in Impact. Baseline adaptive unchanged; preset labels explicit. |
| TP-02 | R/P1 | Separate batting and bowling defaults for powerplay/middle/death, lineup-specific bowler ordering, strategy for chase/defend; simple mode no mandatory conditions. |
| TP-03 | R/P1 | Advanced rule: IF public match condition(s) THEN legal action suggestion. Candidate maximum 12 enabled rules/side per playbook, up to 3 AND predicates/rule (no free code, arbitrary network or hidden state). Reorder via accessible controls. |
| TP-04 | R/P1 | Allowed predicates: innings, phase, legal overs, wickets lost, score/target, required/current rate if defined, eligible bowler role/quota, available batter/bench, known pitch. Operators =, ≥, ≤, range; validate units and value bounds. Unknown predicate evaluates false. |
| TP-05 | R/P1 | Actions: batting intent, bowling intent, next-batter preference, preferred bowler/role, optional Impact candidate. Each action checked against live snapshot. Invalid choices fall through to next legal rule/default with reason; no illegal side effects. |
| TP-06 | R/P1 | Evaluation once at boundary using frozen prior event state: mandatory legality → latest timely explicit live override → matching ranked conditions (first legal by action category) → phase default → adaptive fallback. Atomic resolution of mutually incompatible action combos. One match-effective command journaled. |
| TP-07 | R/P1 | Rules versioned and saved; conflict preview for overlapping predicates, impossible quota, undefined chase terms and duplicate actions. Reorder, disable, copy, reset; edit future default only, no silent mutation of active match snapshot. |
| TP-08 | R/P1 | Preview/test via labeled sample situations and noncompetitive practice, no seed fishing or actual future event forecast. Show which rule fired, why fallback used; rival strategy private. |
| TP-09 | R/G/P1 | Live vs offline fairness: paired seeds, equally informed agents, matched lineups/roles/pitches; test trivial dominant plans, skill sensitivity and ability to prepare valid plan quickly. Require no statistically supported universal dominant preset. Proposed gap gate for comparably prepared offline vs attended play ≤5 percentage points after controlling for skill/lineup (needs approved study). |
| TP-10 | R/P1 | Saved defaults and per-competition playbook selection persisted across devices. If player sold or condition unavailable, flag affected future plan, provide transparent role-based fallback. No paid extra competitive rules. |

Examples (illustrative, not guaranteed optimum): first-six-over batting with 0 wickets → attack; ≥2 early wickets → balanced/safe; chase requires >11 RPO with ≥4 wickets in hand → attack; spin-friendly middle phase → eligible spinner preference; death → reserve trained death specialists; eligible batting replacement after collapse → opt-in Impact. Competing rules ordered explicitly; invalid substitution cannot consume Impact usage.

### 8.3 Rules for scoring and tie resolution

- Legal over display 17.4 means 17 completed overs and four legal balls, not decimal overs. Overs for rates = legal balls/6. Score, batter balls, bowler legal balls, runs, wickets, byes, leg byes, wides, no-balls and non-bowler dismissals derived only from generated events.
- NRR = 6×aggregate runs scored / aggregate allocated legal balls faced − 6×aggregate runs conceded / aggregate allocated legal balls bowled. All-out innings use 120 allocated balls; successful chase actual legal balls. Regular season only, full precision rank, display 3 decimals; zero denominator 0 for table before games. Tie-break scores excluded.
- Playoff Super Over V3: one legal over per side or two wickets, chase ends when exceeds target. Original second-innings side bats first; if tied alternate order. Three automatic eligible batting nominees, previously dismissed in prior tie-breaks ineligible; most suitable eligible bowler not the previous tie-break bowler. Maximum 32 attempts in reference implementation; insufficient batters/bowlers or unresolved tie → controlled replay with audit. Preserve existing automatic nominations unless separately approved. Do not describe as exhaustive official playing conditions.
- A tactical substitution changes active XI as game-specific Impact rule, retains historical event credits, legal capacity and nominated eligible lineup. No return of removed player. Resolve already-batted/dismissed player loopholes in adversarial engine tests.
- Proposed failed-playoff replay policy: reschedule at next safe window, retain attempt journal; after 2 failed full-fixture attempts put into operator review (G), no arbitrary winner, refund/competition resolution per approved exception policy.

### 8.4 Simulation validation baseline (do not regress)

V3 calibrated anonymous phase outcomes on 141 eligible 2023–24 matches from licensed Cricsheet data; compared 140 2025–26 holdout matches, no real cricketer identities in generation. Preserve source provenance and license. Model is balanced 2023–24-era, not exact IPL recreation; high-scoring drift and 200+ totals underrepresented. Existing 1,200 simulated matches: first mean 183.10, SD 34.62, wickets 6.49, all-out 8.83%, chase wins 52%, RPO phases 9.15/8.65/10.35; 30.33% first-innings 200+, 16.80 sixes/match, 16.71 extras. Training thresholds: mean ±5%, SD ±15%, wickets and phase RPO ±10%, all-out ±5 percentage points vs training. Compare held-out drift transparently.

Paired V3 same-cohort strategy results (200 per strategy): safe 10.5% wins, balanced 37.5%, attack 38%, adaptive 45% vs adaptive opponent; not proof of global tactical balance. Rerun symmetry, role matchups, phase-aware tactics, legal rotations, repeated seeds, offline fairness and edge situations when changing engine. Preserve fatigue adjustment for sustained aggression until new calibration.

## 9. Match Intelligence and career analytics

| ID | State/priority | Requirement + acceptance |
|---|---|---|
| MI-01 | R/P1 | Full chronological scorecard: batting rows (R/B/4/6/SR/dismissal if supported), bowling (O/R/W/Econ), extras and total; reconcile to legal events and disclose unsupported fields. No invented catches. |
| MI-02 | R/P1 | Fall of wickets, partnerships from actual events, phase RPO, cumulative scores by over, target trajectory and required rate. Charts with numerical alternative, clean axes and legal over formatting. |
| MI-03 | R/P1 | Three meaningful turning points from observable score/risk/phase changes, e.g. two wickets in over, scoring acceleration. Explain observed consequence; no unsupported counterfactual or false attribution of causality. |
| MI-04 | R/P1 | Player performance review vs role and opposition; actual runs/wickets/economy, opportunities; sparse sample caveat. Proposed player-of-match rubric uses normalized role contribution, consistent ties and excluded unsupported data; validate before award. |
| MI-05 | R/P1 | Tactical review lists own chosen/effective intent and which saved condition applied; compare phase outcome to context and available baseline, not opponent confidential rules. Indicate missed/expired decision. |
| MI-06 | R/P1 | Actionable recommendations link to squad, training, playbook or scouting, prioritized by repeat weaknesses and roster fit; explain uncertainty and possible alternate plan. No payment upsell. |
| MI-07 | R/P1 | Match replay uses immutable chronological journal, play/pause/speed locally; never alters real match state. In-progress playback only events already released. Failed attempts labeled and not included in career stats. |
| MI-08 | R/P2 | Analytics trends: player and club by competition/season, home/away if meaningful, phase, opponent, head-to-head, comparable era/engine version. Denominators and no-data states explicit. |
| MI-09 | R/P2 | Historical records and scouting insights use only authorized public match data; season averages exclude tutorial/practice unless separate label. Transfer review integrates player contributions during ownership not lifetime as if all own. |

## 10. Competition system — unlimited custom leagues, ranked and social events

### 10.1 Custom league lifecycle

League instance/season is distinct from permanent club. RECRUITING → SCHEDULED/ACTIVE REGULAR → PLAYOFFS if enabled → COMPLETED; CANCELLED/ABANDONED separately and terminal. Membership: INVITED (not committed) → HELD/RECRUITING → ACTIVE → COMPLETED/LEFT/REMOVED/INACTIVE as allowed. No account-level membership cap. Fixtures only inside respective league. Leagues hub shows league-specific status and team capacity (e.g., 5/8), not account participation limit or fixture carousel. Home can link next/live fixture.

| ID | State/priority | Requirement + acceptance |
|---|---|---|
| LG-01 | C/P1 | My Leagues: Active, Recruiting, History; filter/search/sort/paginate, optional status/competition filters. Show league name, status, own standings/progress, participant capacity; no account quota. Zero leagues → discover/create. |
| LG-02 | B/R/P0 | Create custom league with moderated 2–50 char name, public/private, 4/6/8/10 capacity, 1/2/3/7 rounds per week, optional playoffs, publish fee schedule before commitment. Fee cannot be arbitrarily chosen by commissioner in launch model. |
| LG-03 | R/P1 | Discover public recruiting leagues; filter team capacity, frequency, fee, friends, start expectations; safe preview rules, wallet impact, opt-in join. Private rooms inaccessible without valid code/membership. |
| LG-04 | C/G/P1 | Create/join transaction: lock competition and wallet rows, validate eligibility/capacity/invite/duplicate, create membership and fee hold together, return receipt. Failed attempt no charge/slot. Join unlimited eligible leagues if earned fee affordable. Organizer same published fee (recommended). |
| LG-05 | B/R/P1 | Waiting room member list, vacancies, fee-hold status, invite share/reissue, schedule rule and recruitment expiry. Commissioner can update allowed settings before commitments; after any confirmed hold, freeze fee/capacity/cadence/playoffs; cosmetic name change moderated. |
| LG-06 | R/G/P1 | Recruiting timeout candidate 7 days; one consented extension up to 7 days candidate, visible due date, cancellation releases all holds; no automatic reopening or hidden fee. Last member leaves → cancel; vacancy reopens on allowed withdrawal. |
| LG-07 | B/R/P1 | Organizer leave/inactivity: transfer role to earliest eligible active consenting member (baseline stable ID transfer); rotate private invite, audit. If none, cancel recruiting and release; active schedule runs independently regardless commissioner. |
| LG-08 | R/P1 | Invite scoped to league, random token, expiry candidate 72h, revoke/reissue, new link for authorized organizer; cannot enumerate private league data. Valid join still rechecks capacity, fee, status. Friend blocking respects invite policy. |
| LG-09 | B/R/P0 | Start when full (after fee holds validated and approved policy settle); create all pairs once with distinct fixture ID, versioned format and schedule, no mid-season competitive rule edit. Start-time preview candidate first fixture ≥10 min after start (baseline). |
| LG-10 | B/P0 | League detail tabs Overview, Standings, Fixtures/Results, Participants/Rules, Bracket if active; table P/W/L/T/NRR/Pts, show full-precision tiebreak legend, user highlight not color only. Stage/progress and local fixture times. |
| LG-11 | B/P0 | Round robin and playoff rules R-16/17. 4/6/8/10 teams ⇒ 6/15/28/45 regular fixtures. Standings exclude playoffs. Champion determined only after valid completion, runner correct, archive bracket and points. Exact equality final fallback visible; recommended ranked sporting tiebreak review separate. |
| LG-12 | R/G/P1 | Recruiting withdrawal full hold release. Active withdrawal is not retroactive: confirm no refund by default after valid start; club's saved plan continues autonomously until scheduled finish (no new user manager choices if resigned); no deletion of past results or gifting wins. If safety/ban/deletion requires removal, apply published neutral/forfeit/no-contest rules after owner approval; do not expose account reasons. |
| LG-13 | R/G/P1 | Cancellation: before start release held fees; after system fault preventable by service, propose full eligible fee refund if season ends cancelled, historical completed matches preserved as nonqualifying for cancelled title; no champion or league payout. If completed title invalidated due to abuse use audited sanction policy, never silent edits. Active matches retain immutable journals. |
| LG-14 | R/P1 | Season archive: final standings, champion, participants, bracket, all fixtures, awards, rule version and receipts. Create next season/rematch with explicit opt-in and new fee preview; no automatic membership, extra charge or team reset. |
| LG-15 | R/P1 | Calendar only within league; Home summarizes nearest actionable fixture and additional count/link. Notifications opt-in, group overlaps, timezone/DST safe, reschedule reasons; cancelled fixture cannot remain active CTA. |
| LG-16 | R/P1 | Unlimited membership scale: cursor pagination, independent per-competition selections, search, sort, no account participation count/limit; request rate limiting only against abuse not hidden quota. |

### 10.2 Unlimited-league scheduling and shared roster (critical design decision)

V3 schedule shifts conflicts in 30-minute increments and rejects simultaneous matches for same club. Unlimited membership cannot rely on indefinite serialized waiting. Recommended versioned architecture:

1. Calendar scheduler keeps round cadence and tries to avoid overlaps for live attendance, with a proposed scheduling deviation limit 24 hours from ideal slot; fair stable order, no privilege for payment or rank.
2. If no suitable slot, run independent **asynchronous fixtures** at scheduled server time with the club's legal saved plan. The same unique owned player can appear in multiple independent custom fixture snapshots (virtual competition, not physical simultaneous cricket); no duplicate ownership; player form/readiness is competition-local where enabled. Tell manager about overlapping matches and automatic fallback.
3. The user may attend any live fixture, switch views, or manage none; server advances all independently. No need to be in multiple places. Keep same legal decision windows. Optional prioritization affects notifications only; no personal participation cap.
4. At the lock, snapshot actual owned eligible players, skills, base/override plan, rule/engine version, captain/keeper and all applicable data. If a pending sale makes future eligibility invalid, choose legal fallback. A later ownership transfer cannot change a locked/ongoing match.
5. **Transfer lock migration gate:** retain old live-lock/45-minute cancellation in baseline until new snapshot semantics regression-tested; recommended remove active-match settlement lock after signed roster-snapshot commit, allowing transfer for future fixtures while old appearance remains attributable to old club. Avoid lock starvation by repeated new fixtures; retire/release policy must be consistent. Never allow a sale to rewrite existing result. If policy not activated, keep serial engine on closed test; no unrestricted public launch.
6. Account-wide reward and growth budgets fire independently of attendance; actual game stats and titles remain accurate. No permanent global fatigue, injury or skill acceleration proportional to membership. Exact simultaneous fixture behavior and reward cap must pass adversarial load/economy and UI tests.
7. If worker capacity or outage prevents a slot, surface reschedule/pending and apply bounded recovery; do not silently drop fixture, mint rewards or refuse membership for a hidden arbitrary number cap.

### 10.3 Ranked championship (P2, G)

| ID | Contract/acceptance (R/G unless specified) |
|---|---|
| RK-01 | Separate standardized competition with consistent season cadence, format and rules. Proposed 4 divisions (Rookie, Contender, Elite, Champion names illustrative), one ranked campaign per season; unlimited custom membership unaffected. Require verified valid club; no paid access or fee-linked prizes. |
| RK-02 | Initial placement by eligible matches and composite performance, not wealth; candidate 5 placement matches. Matchmaking brackets based on demonstrated strength, population and bounded roster power; never hide paid advantage. If sparse pool, wait/season rollover or explicitly disclosed nonranked AI practice; no hidden bots. |
| RK-03 | Candidate 8 teams, 2 rounds/week, 7 rounds (~4 weeks) plus promotion stage if approved. Publish fixed rules, deadlines, eligibility and season length before commitment; no mid-season changes. |
| RK-04 | Candidate top two promote, bottom two relegate (top/bottom division boundaries stay); remaining stay. Points then unrounded NRR, wins, head-to-head where fair, sporting playoff if feasible; stable fallback disclosed if needed. Test against sandbagging/arranged matches. |
| RK-05 | Absent manager auto-plan; no forced online attendance. Sustained inactivity reviewed after season; placement recalibration on return, never delete history. No excessive rank penalty from purchased power. |
| RK-06 | Leaderboards global/region opt-in, pagination, season/history, position and sample context; hide deleted identity, preserve results. Detect collusion, deliberate tanking and smurfs with audited risk review and appeals. |
| RK-07 | Rewards cosmetic/recognition under global cap, separate earned badges and titles, no transferable monetary prize; verified season close once. Ranked launch needs eligible population, match balance and operational capacity. |

### 10.4 Friendlies, cups and later formats

LG-17 (R/P2): challenge consenting friend, preview rules/availability, accept/decline/expire, no ranked reward/CR farming, no fee unless separately approved. Practice AI clearly labeled.  
LG-18 (L/G/P3): community/youth cup eligibility by age/role at lock, fixed knockout or group rules, bracket, bye/cancel handling, roster legality, reward cap; no separate exploitable supply.  
LG-19 (L/G/P4): representative international competition (original fictional nations/regions, no real marks); design selection, eligibility by disclosed fictional origin, participation consent, schedule, manager role and roster conflict, selection appeals. National appearance cannot transfer ownership or grant uncontrolled XP/fees. Exact name/format needs approval.

## 11. Economy, fees, reward budgets and monetization

### 11.1 Two strictly separate resources

| Currency | Sources | Sinks | Forbidden |
|---|---|---|---|
| CR (Auction Credits) | welcome, eligible periodic grant, net player sale; any future income gated | player purchase, fee burn, proposed virtual entry fee, gated scouting | buy with real money or Coins, direct transfer/donation, conversion, withdrawal, negative balance, paid bailout |
| Club Coins | baseline match/league rewards, future milestones, optional verified ad/IAP only when approved | fixed-price cosmetic catalogue | athletes, entry fee, training, tactics, CR conversion, gambling/cash-out |

Every balance has journaled credits/debits and derived total; holds separate and are not expenses. Available CR = total − active bid max holds − active fee/other reservations. No allocation of same funds twice. Pre-grant cap uses total (including held). Display numeric units explicitly, no combined "wealth". No exchange market.

### 11.2 Fee policy — explicit recommended launch candidate, gated

| ID | State/priority | Rule & acceptance |
|---|---|---|
| EC-01 | C/G/P1 | In-game league fee on joining/creating, published before confirmation. Recommend earn-only CR, platform-defined uniform fixed fee candidate 10 CR per eligible custom league (simulate 5/10/15, separate entry resource only if necessary). User has not approved exact currency/amount. |
| EC-02 | R/G/P1 | Reserve fee atomically with membership. Organizer pays same as others under proposal. No fee on rejected invite/full/duplicate/insufficient CR, no duplicate on retry. Show total and held balance plus receipt. |
| EC-03 | R/G/P1 | Settle held fee into transparent currency sink at successful start; all valid holds captured and fixtures created in one recoverable workflow, no organizer revenue/pool. If start fails, stay recruiting or cancel and release; never half charge. |
| EC-04 | R/G/P1 | Pre-start allowed leave/cancel/expiry releases hold 100%. Active voluntary withdrawal no refund candidate; provider-caused cancelled season full fee refund candidate. Abuse sanctions/force majeure reviewed with published policy, no arbitrary discretionary confiscation. Audited refund once per membership. |
| EC-05 | R/G/P1 | Entry fee policy immutable for committed members. New price applies to new competitions only. Explicit confirmation for new season/rematch. No auto-renewal. |
| EC-06 | R/P1 | Practice/tutorial free, market browse/analysis free. Show affordable options, earned grant eligibility and recovery; do not sell a competitive alternative or force asset liquidation. If reasonable fee prevents new/returning user participation, reduce fee or approved alternative earned resource before launch. |

### 11.3 Rewards and abuse control

| ID | State/priority | Rule & acceptance |
|---|---|---|
| EC-07 | B/P0 | Welcome/periodic CR per R-01/R-12. Publish eligible qualifying action categories (proposal: first valid meaningful market, weekly training, competition/lineup/plan action; prevent repeated no-op triggering); backend current activity behaviour verified in migration. No inactivity accrual or repeated grants. |
| EC-08 | B/P0 | Role-aware system market supply R-13; no fake users, arbitrary live price inflation or repeat unlimited academy supply. System lots burn CR. Peer transfer fee and settlement correct integer math. |
| EC-09 | B/P0 | Match coin amounts and rolling caps R-19; server ledger per fixture/club. Display eligibility and cap reason, do not suppress results or progression record. |
| EC-10 | B/G/P1 | Existing league rewards R-20 uncapped per completed league; proposed account-global **1,000 league-reward Coins per rolling 28 days**, first chronologically qualified completion/partial remaining amount, transparent cap, no deferred bank. Test alternatives 500/1,000/2,000 vs economy and retention, zero additional currency for exceeding cap but full title/records. Not approved final. |
| EC-11 | R/G/P2 | Milestone XP/coins, friend/practice, academy and ranked rewards under global policy; cap same-purpose actions, no resets on transfers or memberships. Reward order deterministic event timestamp then stable ID. Protect low-frequency managers against impossible match-count goals. |
| EC-12 | R/P1 | Detect repeated peer transfer pairs, suspicious account clusters, extreme outlier prices, bot bidding, feeder abuse, sham leagues, duplicate accounts and reward farming. Review privately, no public shaming or automatic guilt. Risk-based throttling, reason codes, proportional sanctions and appeal. |
| EC-13 | R/P1 | Dormant assets/credits reported separately; no forced seizure/relisting. Recovery path through safe roster, eligibility grants and system supply. Tombstone deleted accounts after approved retention policy. |
| EC-14 | R/P1 | Ledger/hold reconciliation and finance operations: deterministic sequence, immutable reason/source ID, refunds via compensating entries, zero mismatch. Uncertain charge freeze relevant mutation until receipt recovery; trusted staff cannot silently edit balances. |

### 11.4 Economy validation and controls

V3 role-aware isolated Monte Carlo (5 scenarios × 5 seeds × 1,000 clubs × 52 weeks) preserved roster/ledgers, normal inflation ~20%, high churn dormant share 41.3%, low release 75.8% full rosters; assumptions not market forecasts. Must rerun with new unlimited participation, fee settlement, concurrent fixture snapshots, reward cap, age cadence and scouting when enabled. Include new/old managers, whales in cosmetic-only economy, 1/3/10/20/100 memberships, low-fill/cancel rates, bot/collusion, 0 spending, high churn, near-full squads, role scarcity and low release. Simulate liquidity, longitudinal affordability, fee burden by cohort, distribution of matches and delay, rare-role concentration, training growth, rewards/cosmetics demand and operator costs.

Baseline guardrails: ≥85% active clubs affordable (reference metric >=100 CR; track *available* after holds separately); full squads <40% active; credit price move within ±20%/28d; top-decile credit share ≤25% active total (also report all/dormant); zero negative balance, duplicate ownership/settlement, fees or awards, ledger mismatch. Proposed additional: at least 90% new/returning eligible managers can afford one suitable league plus maintain reasonable recruitment path; <5% eligible joins blocked solely by fee affordability after first-cycle cohort analysis; define/test population denominator. Review breach with controlled versioned change, no arbitrary removals. No numeric claim is achieved for v2 yet.

### 11.5 Commercial model (free-to-play)

| ID | State/priority | Requirement + acceptance |
|---|---|---|
| MN-01 | C/P1 | No mandatory purchase to play competitive loop; base analytical/tactical tools free; ads never interrupt bid, match decision, checkout, confirmation or urgent tasks. |
| MN-02 | R/P1 | Fixed-price cosmetic catalogue and inventory: preview, buy, equip, unequip, already owned, insufficient Coins, pending, clear receipt. Original jerseys/crests/frames/match/stadium themes; no stat effects. |
| MN-03 | R/G/P2 | Optional voluntary rewarded ads, cosmetic Coins only, clearly show amount before ad. Proposed daily cap 3 verified rewards; ad callback verified and idempotent, no reward for absent/unverified callback; no competitive advantage. Age/privacy/consent and poor network handling, user can decline. |
| MN-04 | R/G/P2 | Optional fixed-price Coin packages or direct cosmetic IAP after platform review. Verified receipt and device restore; cancelled/pending/refund/chargeback reconciliation; no promise of external value, transparent pricing and local currency as applicable. |
| MN-05 | L/G/P3 | Optional sponsored cosmetic collection and clearly labeled nonintrusive branding; age/content review and report/unavailable states. Sponsor visibility confers no competitive power. |
| MN-06 | L/G/P4 | Voucher/promotion screen retained only as gated separate concept; no real-value rewards tied to competitive participation, fees or purchases. Disable until jurisdiction, legal/store review and product approval. |
| MN-07 | R/P1 | Business validation: active-user infra cost, optional ad opt-in/completion, cosmetic conversion, payer/nonpayer competitive parity, D7/D30 and support burden. No revenue projections from fictional currency or synthetic agents. Commercial activation requires measured sustainability and verified integrations. |

## 12. Club, legacy, social and long-term progression

### 12.1 Club and public identity

| ID | State/priority | Requirement + acceptance |
|---|---|---|
| CL-01 | C/P1 | Club hub: original crest/name/jersey, manager profile, personal achievements, wallet, records, trophy room, customization/inventory/shop, settings. No repeated global header; distinguish club and user. Ownership-only controls invisible to visitor. |
| CL-02 | B/R/P0 | Wallet: total/available/reserved CR, bid/fee holds, separate Coins, filter all/recruitment/competition/rewards/purchases/refund; transaction detail ID, event/time, amount and status. No combined total or unconfirmed success. |
| CL-03 | R/P1 | Public manager/franchise view: opted-in display name, avatar, region, crest, club history, rank, records and shared results; never wallet, private max bid, private invites, contact details, identifiers or opponent playbook. |
| CL-04 | R/P1 | Trophy cabinet: title per league/season once; type/rank, date, competition history, bracket/standings, zero trophies meaningful empty. Distinguish cosmetic medals and official win. No title if cancelled. |
| CL-05 | R/P1 | Career club stats: matches/wins/losses/ties, win % = wins/(wins+losses+ties), totals separated by format/league/ranked; zero denominator dash. Historic nonqualifying, cancelled, failed or practice attempts excluded from official counts unless separately shown. |
| CL-06 | R/P2 | Club records: highest team score, biggest win by runs and by wickets separately, streak (ties break win streak), top scorer/wicket-taker across club appearances; tie sharing/earliest record rule and sample context. |
| CL-07 | R/P2 | Club timeline: creation, completed transfers, development milestones, league titles, rivalries and retirement. Events from real records once, chronological, private financial detail owner-only. |
| CL-08 | R/P3 | Hall of Fame: nominate retired players with actual club history (candidate ≥20 official club appearances or distinguished objective milestone, approval before launch); citations to stats, no paid nominations; preserve former owner attribution and display historic player data. |
| CL-09 | B/R/P1 | Customization: preview original crest, kit, profile frame, scoreboard/stadium theme; compatible equipment one per category, none/default selectable, preview vs equipped clear. Owned items accessible after sign-in; never change skills. |
| CL-10 | R/P1 | Settings: language, timezone display, sound/music mute, reduced motion, notifications/quiet hours, accessibility, account, privacy, support. Changes persisted and undo/retry where appropriate; destructive confirmations separate. |
| CL-11 | R/P2 | Reputation and manager level use GX-06/07; career milestones, transparent unlocks, no gameplay advantage or privately purchased status preference. |

### 12.2 Social and community

| ID | State/priority | Requirement + acceptance |
|---|---|---|
| SO-01 | R/P2 | Search by moderated public manager/club handle; opt-in discoverability, friend request/accept/decline/remove/block, pending and expired states. No public real contact info. |
| SO-02 | R/P1 | Share private league invitation via scoped expiring token and platform share where supported; friend targeting respects blocks. Public result/share card only permitted elements, no opponent private data. |
| SO-03 | R/P2 | Rivalry history: actual head-to-head official W/L/T, match history, recent encounters, optional challenge; no fabricated rival or harassment prompts. |
| SO-04 | R/P2 | Friend challenge and friendly lobby per LG-17; mutually consented, expiry, declined/blocked state, notifications not spam. |
| SO-05 | R/P1 | Factual auction and club activity feed scoped by owner/visibility, unread/read, filters; deep link to historical receipt if resource expired; no fake users or chat required. |
| SO-06 | R/P1 | Notification policies: outbid, auction ending (opt-in), completion, training availability, match reminder/reschedule, reward/refund, invitation and security. Group by priority, quiet hours/timezone; urgent in-app state remains accurate. Deduplicate by event/client; old link to archive. |
| SO-07 | R/P1 | Report inappropriate name/crest/avatar, suspicious trade, cheating, match issue or abusive invitation; attach relevant in-game evidence, private queue, case status and appeal. Block removes discovery/invite/communication without covertly altering scheduled match fairness. |
| SO-08 | L/G/P3 | Alliances: opt-in group with name/crest, owner/officer/member roles, invite/leave/removal logs, officer succession, visibility/moderation, community cups; no direct CR transfers, shared player ownership, fee pools or market collusion. Candidate group size validated for operations; no effect on custom league limits. |
| SO-09 | L/G/P3 | If messaging/chat later added, launch only with age/privacy controls, mute/block/report, rate limits, moderation and evidence policy. Core social auctions rely on verified activity, not unrestricted chat. |

### 12.3 Advanced club ownership — independently gated, not cut

| ID | Stage | Feature contract and scenario |
|---|---|---|
| EXP-01 | L/G/P3 | Supporter identity: earned participation and trophy milestones, bounded reputation-based fan count/tiers, no invented real followers. Transparent milestones and inactivity decay only if approved, no compulsory purchases. |
| EXP-02 | L/G/P3 | Stadium visual progression: owned cosmetic tiers, preview, equip and original venue art; default functional stadium for every club, no paid performance advantage. |
| EXP-03 | L/G/P3 | Pitch/ground management: choose approved balanced/pace/spin variant within competition rules; standardized ranked neutral or symmetric random pitch (candidate); opponents see conditions at same time, no paid pitch advantage or unlimited advantage. Calibrate fairness before activation. |
| EXP-04 | L/G/P3 | Academy and mentoring PC-08/09; periodic constrained intake, scouting/role fit, no independent limitless athlete supply. |
| EXP-05 | L/G/P4 | Fan/ticket economy: use fictional attendance tied to approved reputation, competition and transparent pricing, calibrated earned virtual income (currency and caps pending), no real ticket sales. Simulate low attendance/churn and cap farming across unlimited leagues. No surprise costs. |
| EXP-06 | L/G/P4 | Fictional sponsorship contracts: choose clearly described optional term/reward/objective, not paid competitive boost; eligibility, missed objective, cancellation, expiry, renewal opt-in and receipt. Separate commercial ad sponsorship from simulated club income. |
| EXP-07 | L/G/P4 | Player contracts: optional agreed term, wage/upkeep and renewal with advance notice, transfer contract treatment and retire/cancel. Defaults preserve permanent roster until model approved; no surprise forced roster removal, no debt or pay-to-save club. |
| EXP-08 | L/G/P4 | Salaries: only within jointly simulated income/expense policy and earned affordability; explain budget before signing, fixed obligations, no negative CR, fallback grace/safe recovery if insufficient, no paid bailout or coercive sales. No contract/salary activation independently of EXP-05/06. |
| EXP-09 | L/G/P4 | International representative tournament LG-19: distinct fixtures, selection transparent, club ownership remains, player record separates representative matches, neutral competitive rules, no reward duplication or global fatigue exploitation. |

## 13. Information architecture, screen inventory and visual contract

### 13.1 Navigation and screen ownership

Five persistent destinations only: HOME / MARKET / SQUAD / LEAGUES / CLUB. Match Centre contextual from Home, match notification or league fixture. Back preserves match state (server clock never pauses). Wallet reached from relevant balance or Club. Full-screen task may hide nav in live/checkout/onboarding only when usability tested, explicit back/close. Keep existing approved bottom bar on main destinations. No global club/currency header on Leagues or Club; use section heading and relevant local controls. No aggregate upcoming fixtures on Leagues hub, no account-level participation quota.

| Home | Market | Squad | Leagues | Club |
|---|---|---|---|---|
| Live/next meaningful match | Browse and trending | Roster/health | My Leagues | Club/manager profile |
| Prepare for match | Auction detail, compare | Player profile/careers | Discover/join/create | Wallet/ledger |
| Needs attention | Bid confirmation, watchlist | XI, batting order, bench | Waiting room/invite | Trophies/records |
| Activity/notifications | My bids/listings | Training, playbooks | League details: standings/fixtures/results/bracket | Legacy/timeline |
| No-league/practice recovery | Sell/release link/receipt | Scout/academy later | Ranked later, history | Inventory/customize/shop/settings |

Every urgent action links to its relevant underlying object, not a dead decorative card. Home hero no match: discover leagues or free practice; live match CTA leads to actual live fixture; multiple live/next: prioritize unresolved decision/deadline, expose count and contextual choice. Never display sample mockup balances, name or opponent as real data.

### 13.2 Original 50-screen contract — preserved and corrected

Status below describes target release, not completion. IDs S01–S50 retain original V2/V3 numbering; additional screens are in §13.3. Multiple IDs may share route/sheet if functions not lost. Acceptance IDs map to requirements.

| Screen | Target | Main purpose and primary action | State / acceptance | Requirement refs |
|---|---|---|---|---|
| S01 Welcome | P0 | Explain franchise/auction/simulation; continue | Offline retry, disclosures; no promised winnings | GX-01 ID-03 |
| S02 Sign-in/recovery | P0 | Verified account, link guest | Expired/rate-limit/duplicate/recovery, consent/age | ID-03 ID-04 ID-06 |
| S03 Franchise setup | P0 | Name, region optional, crest/kit preview; create | Unique identity, moderation, no reroll | ID-01 |
| S04 Starter roster | P0 | Role mix, starter funds, recommended XI; accept | Atomic once, no reroll, explain CR/Coins | ID-02 SQ-01 EC-07 |
| S05 Tutorial | P0 | Disclosed AI guided tactical choice | Skip/resume, no fake human win or farming | GX-01 MT-15 |
| S06 Home | P0/P1 | Live/next match, needs attention, relevant balances | No leagues, no fixture, multiple live/next, actionable recovery | GX-03 GX-08 LG-15 MT-04 |
| S07 Activity/notices | P1 | Read/filter/action | Grouped, read state, deep link historical receipt | SO-05 SO-06 |
| S08 Market | P0/P1 | Browse/search/filter live listings | Empty, stale, slot/CR explanation, refresh without losing filters | MK-01 MK-02 |
| S09 Listing detail | P0/P1 | Inspect player, fit/price/time; bid | Sold/expired/self/slot/funds/pending states | MK-03 MK-05 MK-06 |
| S10 Bid confirmation | P0 | Maximum and escrow/slot preview, binding submit | Deadline race, pending same-key retry, no duplicate | MK-08 MK-09 |
| S11 My bids | P0/P1 | Leading, outbid, closed, reserved | Historical receipt; watchlist link | MK-11 |
| S12 Sell | P0 | Reserve, fee/net preview; list | Role/min roster, nontradable/locked, release distinct | MK-12 MK-14 |
| S13 My listings | P0/P1 | Open/expired/pending/sold/cancelled | No unauthorized cancel post-bid | MK-10 MK-13 |
| S14 Transfer receipt/history | P1 | Actual price and ledger; player link | No history/refund/pending/retired | MK-15 MK-16 |
| S15 Squad | P0/P1 | Role groups, health and XI readiness | Full, role shortage, safety cover, transfer/retirement flag | SQ-01 SQ-02 SQ-10 |
| S16 Player profile | P0/P1 | Skills, development and career | Current owner only actions; sold/retired read-only | PC-01 PC-10 PC-11 |
| S17 Training | P0 | Weekly focus/progress | No-op/cap/repeated, next eligibility | PC-01 PC-02 |
| S18 XI | P0 | 11 and 5; validate/save | Duplicates/invalid roles/sold/auto fallback | SQ-03 SQ-05 |
| S19 Batting order | P0 | Ordered XI, move buttons | Keyboard alternative, dirty state | SQ-04 |
| S20 Offline tactics | P0/P1 | Defaults, conditional plan, Impact mode | Saved timestamp/version, fallback/conflicts | TP-01–TP-10 |
| S21 My Leagues | P1 | Active/recruiting/history league cards | No account cap/fixture carousel/header, zero → discover | LG-01 LG-16 |
| S22 Discover leagues | P1 | Filter public rooms and fee/cadence | No private disclosure, full/active/fee/duplicate | LG-03 LG-04 |
| S23 Create league | P1 | Format, capacity, visibility, cadence/playoffs, fee | Validate and confirm; no personal membership cap | LG-02 LG-04 |
| S24 Waiting/invite | P1 | Members, vacancy, code, fee hold | Expiry/reissue, withdrawal, timeout/succession | LG-05–LG-08 |
| S25 League overview | P1 | Overview/stage, tabs, rules, standings | Recruiting vs started vs complete; no global fixtures | LG-09 LG-10 LG-14 |
| S26 League calendar | P1 | Fixtures/results within selected league | Local time/reschedule/overlap/notification | LG-15 §10.2 |
| S27 Points table | P0 | P/W/L/T/NRR/Pts, own highlight | Zero matches, exact tiebreak, rounded display | LG-10 LG-11 |
| S28 Playoff bracket | P0/P1 | Seeded bracket and qualification | Pending/tie/replay, no future fake winner | LG-11 MT-12 |
| S29 Pre-match lobby | P1 | Pitch/opponent, XI, plan and deadline | Invalid lineup fallback, future/locked state | MT-01 MT-02 |
| S30 Toss | P1/G | Show authoritative toss/optional choice | Offline default, expiry, no reroll | MT-03 |
| S31 Live match | P0 | Pinned score/match state, tactics | Reconnect, stale, pending, no ad interrupt | MT-04 MT-09 MT-10 MT-13 |
| S32 Batting decision | P0 | Intent/eligible next batter | Deadline/illegal choice, risk explanation | MT-05 |
| S33 Bowling decision | P0 | Intent/legal bowler and quota | No consecutive/invalid quota, fair fallback | MT-06 |
| S34 Impact substitution | P0 | Preview nominated incoming/outgoing | One use, active batter/keeper/quota legality | MT-07 |
| S35 Innings break | P1/G | Target and plan review | Shared timer/auto, no unilateral pause | MT-08 |
| S36 Live/full scorecard | P1 | Batting/bowling/extras/overs | Actual data/unsupported fields, frozen completed | MI-01 MI-02 |
| S37 Match result/review | P1 | Margin, reward, turning points/next action | Tie/replay/eligibility, no duplicate award | MT-12 MT-14 MI-03–MI-07 |
| S38 Season results | P1 | Champion, position, rewards, history | No reset; cancelled/no champion; cap reason | LG-14 EC-10 |
| S39 Archive/history | P1 | Seasons/club timeline/records | No history and retired link | CL-04 CL-05 CL-07 |
| S40 Club profile | P1 | Manager+club identity, trophies, wallet links | No global header, public/owner distinction | CL-01 CL-03 |
| S41 Wallet | P0/P1 | Separate CR/Coins, holds/transactions | All reserved, fee/bid/refund reconciliation | CL-02 EC-14 |
| S42 Shop | P1 | Preview fixed cosmetics, buy/equip | Owned/insufficient/pending/failed | MN-02 CL-09 |
| S43 Buy Coins | P2/G | Fixed transparent bundles, verified checkout | Cancel/pending/restore/refund, no competitive conversion | MN-04 |
| S44 Earn Coins | P2/G | Optional verified rewards | No ad/unverified/cap; never interrupt match | MN-03 EC-09 |
| S45 Sponsors | P3/G | Clearly labeled optional cosmetics/branding | Age/consent/report, unavailable | MN-05 |
| S46 Voucher | P4/G | Separate promotional terms if approved | Disabled until review; expiry/duplicate/no fee-linked prize | MN-06 |
| S47 Settings | P1 | Preferences, privacy, recovery/export/delete | Save/retry, accessibility, confirmation | ID-06 ID-07 CL-10 |
| S48 Help/report/appeal | P1 | Support cases, reports, sanctions | Evidence/private status, appeal | SO-07 EC-12 |
| S49 Economy lab | P0 staff only | Simulation and guardrails | Synthetic labeled; no arbitrary live edits | EC-08 EC-14 §15 |
| S50 Admin ops | P0 staff only | Queues, fraud, reconciliation/recovery | RBAC audit, reason-coded remedy | §15 EC-14 |

### 13.3 Additional screens for revised strategy

| Screen | Stage | Main interaction and acceptance | Refs |
|---|---|---|---|
| S51 Player compare | P1 | 2–3 targets or own replacement; synchronized scales and price | MK-04 MK-05 |
| S52 Watchlist/saved search | P1 | Follow/unfollow, closing alert, stale/closed | MK-11 |
| S53 Market value/history | P1 | Comparable transfers, range/confidence, sparse state | MK-06 MK-07 |
| S54 Squad fit/recruitment planner | P1 | Gap, replacement, budget, available-slot tradeoff | MK-04 MK-05 SQ-02 |
| S55 Permanent release confirm | P0 | Irreversible, no compensation, legality check | MK-14 SQ-10 |
| S56 Scouting offers/shortlist | P2 | Potential range, cost, expiry, accept/decline | MK-19 MK-20 |
| S57 Academy/mentorship | P3 | Pair/intake, growth cap and expiry | PC-08 PC-09 |
| S58 Player career/form | P1/P2 | Season/club splits, form/fitness/experience when enabled, retired history | PC-05–PC-07 PC-10 |
| S59 Saved lineups/roles | P1/P2 | Default vs per-league, captain/keeper when enabled | SQ-05 SQ-07 |
| S60 Bowling allocation | P1 | Phase preferences and legal quota feasibility | SQ-08 MT-06 |
| S61 Advanced playbook editor | P1 | Conditions/order/defaults/conflict preview | TP-02–TP-07 |
| S62 Playbook preview/practice | P1 | Labeled sample responses, no hidden seeds | TP-08 |
| S63 League fee confirm | P1/G | Fee hold, refunds, balance/receipt; no charge failure | EC-01–EC-05 |
| S64 League participants/rules | P1 | Published capacity/cadence/fees/current version/commissioner | LG-02 LG-05 LG-10 |
| S65 League withdrawal/cancel | P1/G | Consequences, legal state/refund/recovery, confirmation | LG-06 LG-12 LG-13 |
| S66 Ranked/placement/leaderboard | P2/G | Division/rank/season/promotion; pending/sparse | RK-01–RK-07 |
| S67 Opponent report | P1 | Public history, phase/role/pitch conditions and caveats | MT-01 |
| S68 Match analysis | P1 | Turning points, player review, action recommendations | MI-02–MI-06 |
| S69 Replay | P1 | Event timeline playback/speed, actual snapshot | MI-07 |
| S70 Public manager/club | P1 | Public records, optional friend/report/block; no private data | CL-03 SO-01 SO-07 |
| S71 Manager milestones | P2 | XP, reputation, unlocks, progress/empty | GX-06 GX-07 CL-11 |
| S72 Trophy/record detail | P1/P2 | Actual trophy/record, history and denominator | CL-04–CL-06 |
| S73 Timeline/Hall-of-Fame | P2/P3 | Historic events, players, retirements | CL-07 CL-08 |
| S74 Friends/rivalries/challenge | P2 | Request/consent, head-to-head, block/expire | SO-01 SO-03 SO-04 |
| S75 Friendly/practice lobby | P2 | Disclosed opponent, noncompetitive rules | MT-15 LG-17 |
| S76 Transaction detail | P1 | Hold/charge/refund/receipt chronology | CL-02 EC-14 |
| S77 Inventory/customization | P1 | Owned/equipped/preview original assets | CL-09 MN-02 |
| S78 Supporter/stadium | P3 | Earned recognition, cosmetic ground/approved pitch | EXP-01–EXP-03 |
| S79 Alliance/community cup | P3 | Roles, invites, bracket/consent/moderation | SO-08 LG-18 |
| S80 Sponsor/ticket/contract budget | P4/G | Simulated income/obligation, safe recovery | EXP-05–EXP-08 |
| S81 International competition | P4/G | Selection/consent, schedule and results | LG-19 EXP-09 |
| S82 Support case/recovery status | P1 | Case receipt, updates/appeal, redaction | SO-07 ID-06 |
| S83 Personal objectives/season review | P1 | Optional goals and meaningful next step | GX-05 |
| S84 Match overlap selector | P1/G | Several concurrent fixtures, saved plan state and attended choice | §10.2 MT-09 |
| S85 Notification preferences | P1 | Category toggles/quiet hours/test local time | SO-06 CL-10 |

### 13.4 Visual design system

Original visual direction, not competitor UI replication. Final reference images govern proportions; tokens below are implementation starting estimates based on existing approved direction, not verified pixel samples. Verify actual source colors/typefaces with approved assets; do not replace them by generic flat SaaS cards.

| Token | Recommended starting value and behavior |
|---|---|
| Body | #051520 deep midnight navy; secondary #071E2E; textured dark gradient, barely visible noise, no heavy pattern competing with text. |
| Surface | #0A2232–#0D2B40, angular panels; thin steel-blue #21465B edges, bevel highlight top/left, darker lower edge. |
| Active | #10C8EF cyan → #02A6DB subtle gradient, active nav/icon/indicator and selected affordance; not status alone. |
| Text | #E3EDF6 silver-white, supporting #A7BED0, muted #7894A7 after contrast verification. |
| CTA | #FFD039 gold to #F4BC20, high contrast #071521 label, restrained top highlight and bottom shade; dark shadow. |
| Status | green #3FCB96, amber #FFC14A, red #FF5B61 with icon/text; neutral disabled on surface, no color-only distinction. |
| Headings | condensed sports display (candidate Barlow Condensed ExtraBold Italic / available authorized face); metallic near-white gradient, subtle bottom steel-blue shade, tight letter spacing and short shadow. Body upright legible sans (candidate Inter), tabular numeric stats. Label use uppercase where short, not all body. Font licensing and final exact family owner approval. |
| Type scale | mobile display 28–34px, section 19–22, card title 16–18, body 14–16, micro 12–13; minimum meaningful label ≥12 and accessibility scaling/reflow. These are logical CSS px, not reference bitmap pixels. |
| Spacing | base 4px; 8/12/16/20/24px scale; 12–16px page gutters; cards 12–16px internal, 8–12px between items; no text crowding or dummy headings. |
| Geometry | signature 8–16px clipped angular corners where reference uses them; flat square tabs and forms as functional; no arbitrary pill/card rounding. CTA parallelogram ~10–15° side slant, 1px bright top edge, darker lower bevel, label remains upright/italic independently of clipped shape. |
| Depth | restrained 1px inner/top highlight, subtle 2–4px lower shade and directional shadow. Use grain/texture at low opacity, preserve contrast. No excessive glow, blur, neon or giant shadows. |
| Bottom bar | five equal columns, top steel-blue line, navy textured gradient, reference icon family: solid house; opposed filled block arrows (not thin strokes); three people; trophy; shield outline with solid star. Inactive silver, active saturated cyan; 2–4px straight underline ~65–75% item width, centered. Logical icon 24–30px, uppercase upright condensed label 11–13px, 6–8px icon/label space, bar 66–78px plus safe area. Compare exact reference ratios before acceptance. No circular pill, selected card background or floating nav. |
| Header (Home/Market/Squad when applicable) | original angular multi-panel midnight header, club crest and name, thin vertical divider; right CR/Coins with individual icons/value and notification bell/red unread dot. Slanted cut between identity and resources, thin highlight/shadow. Responsively collapse decorative space, not important balance. No global header on Leagues/Club. |
| Home hero | floodlit night stadium, horizon centered, pitch perspective/wickets, silhouettes/crowd and original angular dark-blue bottom shape with cyan edge as single background asset where provided; dynamic text, crests, time and gold CTA separate UI. No text baked into background. Crop without truncating meaningful pitch/stadium or CTA; contrast overlay. |
| Illustration | original fictional athletes, anatomically coherent two gloves, controlled navy/cyan rim light and diagonal geometric accents; use provided approved illustration assets only after visual verification. No real-player likeness/trademark. |
| Interaction states | hover/focus, pressed (reduced elevation), disabled with reason, loading with text/progress, pending unconfirmed, success receipt, error/action. Keep consistent layout; never obscure timer or money. |

**Asset register:** supplied user reference images in conversation for approved bottom bar, header, typography, home hero, gold CTA; original relevant workspace illustration `boundary-batsman.svg` (verify correct glove count and use approval before production); current Leagues mockup `Midnight cricket leagues dashboard.png`, Club mockup `Mumbai Mavericks Club Manager Home.png` (saved image references; illustrative data, not server values). Earlier alternative generated compositions/colorways are not automatically approved. Product designer must map exact approved file/version for Home, Market, auction detail, Squad, Leagues, Club and reusable artwork/icon/font assets before final asset freeze. Export scalable icons, transparent original crests and responsive WebP/PNG art, asset manifest with rights, dimensions, alt/decoration, source, version, approved status. No new fictional logo or external imagery substituted silently.

### 13.5 UI/UX acceptance and responsive behavior

- 360/390/430px portrait, small 320px reflow, landscape and desktop (≥768/1024/1440) tested; mobile compact summary, desktop comparison/table expansion; not stretched phone design. Fixed nav safe area, content bottom padding, anchored primary action only if doesn't hide content or keyboard focus.
- WCAG AA design target: text contrast 4.5:1 normal/3:1 large, nontext meaningful indicators 3:1; practical 44–48px touch targets, keyboard/visible focus, labels, screen reader, 200% zoom/reflow, reduced motion, no color-only status. Test contrast of real final textured assets not just flat tokens.
- Use summary scan first, expandable detail, one primary action per decision. Confirm irreversible or financial binding actions; no unnecessary modal stack. Modal focus trap/return, Escape close where safe. No hidden destructive swipe. Form errors inline with corrective action.
- Status invariants every screen: loading/skeleton, empty with real next action, stale last-updated read-only cached data, offline retry, pending submission distinct from applied, recovered success receipt, actionable failure and permission/not-found. Preserve filter/form inputs during realtime events; server revalidation before submit.
- Exact numeric units: CR, Coins, RPO, legal overs, time/timezone. Format 1,250 vs 1250 according locale; no made-up numbers. Long manager names gracefully wrap/truncate with full accessible name. Timer announces important thresholds on request, not every second. Match ball updates announced on demand, not overwhelming screen reader.
- Approved art revalidation: compare actual responsive screens alongside exact reference at matching dimensions, inspect icon silhouettes, heading color/depth, background crop, nav spacing/safe area, readable comparison/bidding and gold CTA. Art must not override verified UI function. Require designer/owner signoff, not AI image rating alone.

## 14. Architecture and data contracts

### 14.1 Production target

Responsive client → authenticated API/gateway → modular monolith (identity, players, market, wallet, competitions, match-engine, engagement, cosmetics and operations) → authoritative transactional PostgreSQL or equivalent. Durable job scheduler/queue and transactional outbox; authenticated WebSocket/SSE channels, read models/cache (not source of truth), object storage/CDN, centralized metrics/logs/traces. Start monolithic rather than premature microservices. SQLite/Python loopback reference is not production service. Demo headers, force-finish and dev endpoints never exposed publicly.

### 14.2 Domain model

| Domain | Records and invariant |
|---|---|
| Identity | ManagerAccount, PublicProfile, Session, Consent, Franchise, Preference; one permanent owner, verified session scope; account deletion tombstone/anonymization policy |
| Players | Player, PlayerAttributeVersion, OwnershipEvent, TrainingEvent, Availability, CareerStat, ScoutingOffer, AcademyPair; unique player ID and active owner; player-based training cap across owner changes |
| Market | Auction, BidRevision, AuctionEvent, SlotReservation, TransferReceipt, Watchlist, ValuationSnapshot; one open/pending listing/player, server-ordered bid revision, one settlement |
| Ledger | AccountWallet, LedgerEntry, Reservation(type bid/fee/approved other), Receipt, Refund, RewardEligibility, CurrencyPolicyVersion; integer balance, nonnegative, available ≥0, idempotent compensating entries |
| Competition | LeagueSeason, Membership, Invite, LeagueRuleVersion, FeeReservation, Fixture, ScheduleRevision, Standing, Bracket, RankedSeason, RankEntry; unique league+manager, all pair uniqueness, published rules immutable after commitment, no membership quota |
| Match | FixtureAttempt, MatchSnapshot, PlaybookVersion, SquadSelectionVersion, TacticalCommandRevision, MatchEvent, OverCheckpoint, Result, EngineVersion, Award; immutable snapshot, unique sequence, deterministic replay, one official result/award |
| Legacy | Trophy, Milestone, Record, HistoryEvent, ReputationProgress, RivalryStat, FriendConnection, Block; authorized visibility and provenance |
| Cosmetics | CatalogItem, PriceVersion, Inventory, Equipment, PurchaseReceipt, AdRewardReceipt; unique item+owner, one equipped/category, verified payment/reward once |
| Operations | RequestIdempotency, Outbox, WorkerLease, JobError, RiskFlag, ModerationCase, Appeal, AuditEvent, PolicyVersion; staff action and reason immutable, least privilege |

Authoritative event order by DB revision/sequence and server time; timestamps alone not unique. Apply lock order across wallet, reservation, player, auction and competition transactions to avoid deadlock; retry same request identity. Bid/join/settlement/release/retirement, grants and rewards share wallet and slot primitives rather than independent money logic. Snapshot individual match engine version before play; future changes cannot retroactively affect it. Store match seed privately; spectators never receive future RNG state. History uses immutable IDs and snapshots, public names may be current or clearly historical.

### 14.3 API and event contract (conceptual paths; existing endpoints retained/mapped)

| Area | Reads | Mutations and events |
|---|---|---|
| Identity | account, own club, scoped public profile | register/link/sign-in/revoke/update/delete/export; verified identity; profile changed |
| Market | paginated listings/detail, own bids/holds/history, compare/value | create bid/list/cancel/release/watch; bid accepted/outbid/price changed/expiry/pending/sold/cancelled |
| Squad | roster/player/history/XI/plan/training | save lineup/plan with expected version, train, scouting accept; ownership/training/retirement |
| League | public discovery, private member detail, standings/fixtures | create/join/leave/invite/reissue/consented rematch; fee held/released/settled/refunded/start/schedule/completed |
| Match | scoped snapshot/events/scorecard/replay | command with expected window/sequence and key; acknowledgement, applied/rejected, event stream, result |
| Club | wallet/ledger, records, inventory, settings | equip/buy/preferences/report/friend/block | 
| Admin | metrics/reconciliation/case queue | audited remedial actions, support resolution, policy approval with RBAC |

Every state-changing command includes authenticated identity, request key and operation fingerprint (path + canonical payload), expected revision if applicable. Same key/same payload returns prior result; same key/different payload conflict. Errors machine-readable reason, current version, retryability and safe human message. Distinguish accepted/pending/final/failed. Read caches versioned, no public max bid or restricted invite/seed. Real-time subscription authorized on connect and every scope change, sequence gap triggers snapshot, backoff with jitter. Backend never trusts client countdown, balance, price, ownership, points, rewards or random result.

## 15. Nonfunctional requirements and operations

| ID | State/priority | Release contract |
|---|---|---|
| NF-01 | R/P0 | Managed auth, verified sessions, role/scoped permission on all reads/writes, TLS/encryption, rotated secrets, rate limits, CSRF/session/replay defenses as applicable, no demo impersonation. Threat model and independent security review before public. |
| NF-02 | B/P0 | Atomic ledger/ownership/fee/slot transactions; zero negative balance, double settlement, reward or invalid ownership after retry/concurrency/recovery; append-only remedies. |
| NF-03 | B/R/P0 | Deterministic per-over replay with signed/hashed versioned origin and command journal; resume exact state after process crash. Pin engine per active fixture, test migrations, never change completed score. |
| NF-04 | R/P1 | Proposed staging SLO: p95 ordinary read ≤500 ms, accepted mutation ≤1 s excluding explicitly async workflow, event delivery ≤2 s under representative region/network load; publish degraded state. No client-side false acceptance. Establish actual capacities and measurement boundaries before launch. |
| NF-05 | R/P1 | Load scenarios ≥1,000 simultaneous remote bidding clients, shared wallets, auctions and league joins, separate match worker workload and 1/3/10/20/100 memberships. Target 100 active matches concurrent as initial test envelope, expand against forecasts; local prior 1,000 DB operations across 16 threads is not equivalent. |
| NF-06 | R/P1 | Proposed 99.9% monthly core service availability excluding explicitly communicated maintenance; bid/match time-sensitive outage pauses/cancels/reschedules according to published policy, never exploit downtime. Recovery target RTO ≤60 min, RPO ≤5 min for general data; no loss of acknowledged financial/result commands (durable transaction, recovery reconciliation). Validate feasible budget and staging. |
| NF-07 | R/P0 | Durable workers, leases, retry/backoff, dead-letter and alert, outbox idempotency, bounded replay; no infinite retry. Schedule lag, stuck auction, discrepancy alert, match drift and queue metrics. |
| NF-08 | R/P1 | Privacy by design: minimum PII, no sensitive logs, private plans/wallet, authorized public profile, consent/age review, export/delete retention process. Moderation and security incidents logged and restricted. |
| NF-09 | R/P1 | Device/accessibility requirements §13.5; real-device low bandwidth, offline cached read-only, reconnect/retry, preserve unsaved inputs and pending status. No unsafe mutation queue beyond expiry. |
| NF-10 | R/P1 | Disaster recovery: automated encrypted backups, restoration drill in clean environment, schema/foreign key/ledger/ownership/match hash verification, incident runbook and rollback plan. |
| NF-11 | R/P1 | Staff RBAC: support limited scoped data, fraud investigator, finance remedial action dual approval candidate, game operator; reason/evidence and audit, no silent arbitrary changes or future-seed leaks. |
| NF-12 | R/P1 | Accessibility/privacy/age/content, commercial platform and asset licensing signoff; verified purchase/ads disabled until readiness. Do not claim compliance without applicable review. |

Operations runbook: alert → triage severity → freeze only affected feature if required → communicate status → preserve evidence and acknowledged receipts → reconcile/replay or compensating remedy → review/appeal → controlled restore → incident retrospective. Customer support includes match issue, missing/incorrect reservation, transfer failure, fee refund, duplicate/account recovery, content report and purchase where enabled. Public status excludes private information. Proposed severity/response targets: critical integrity/security action immediately with on-call acknowledgement ≤15 min; broad outage ≤1 h; ordinary support first response ≤2 business days; resource feasibility approval before launch.

## 16. Acceptance scenario catalogue

All cases require fixture/seed where relevant, recorded expected result, exact IDs and real execution evidence. Here are mandatory test specifications, not claims of passed v2 tests. P0/P1 cases gate release; expansion cases gate corresponding feature. Include unit, property-based, integration, concurrency, end-to-end, usability, security and recovery coverage.

| Test ID | Preconditions / action | Expected outcome | Refs |
|---|---|---|---|
| T01 | Interrupt new club allocation; retry identical request | Exactly one club, 18 valid players, 400 CR and 250 Coins once | ID-01 ID-02 |
| T02 | Duplicate identity or guest link across devices | Verified ownership retained, no second allocation | ID-03 ID-06 |
| T03 | Expired auth, wrong user or stolen demo header | Deny, no sensitive data or mutation | NF-01 |
| T04 | New user no leagues/history/rewards | Actionable empty states, no fake data | GX-01 GX-03 CL-04 |
| T05 | Return after 90 days, missed grants/weekly training | Eligibility calculated once, no retroactive stacking, safe XI | GX-08 EC-07 PC-02 |
| T06 | Bid first max 80 reserve 40; challenger max60 | Public 65, only A hold80, correct private visibility | MK-08 MK-09 |
| T07 | Equal max at same clock timestamp | Deterministic stable sequence, one leader, exact price | R-05 MK-09 |
| T08 | Leader raises max, challenger overbids | Incremental hold correct, released loser funds+slot | MK-09 MK-10 |
| T09 | Valid bid in final 30s, repeated extensions | No deadline > original+120s | R-06 |
| T10 | Bid at/after server expiry, client timer stale | Reject, refreshed closed receipt | MK-09 |
| T11 | Invalid amount, self bid, lower previously submitted max | Reject without mutation | MK-09 |
| T12 | Many bids and simultaneous league join exceed wallet | At most lawful reservations; never available negative | EC-02 NF-02 |
| T13 | 22 owned or 21+1 incoming hold, competing win | Deny insufficient unreserved slots | MK-10 |
| T14 | Concurrent settlement and worker retry | Single debit, net sale, fee, owner and receipt | MK-10 NF-02 |
| T15 | Odd fee rounding amount incl .5 tie | Exact versioned integer rounding and ledger | R-07 |
| T16 | Listed player involved in baseline live lock for >45min | Pending then cancellation/release (or versioned new snapshot policy) | R-08 §10.2 |
| T17 | Seller has several outstanding listings; one would break XI | Reject/cancel incompatible sale; legal roster intact | MK-12 |
| T18 | Buyer slot invalidated or player ownership changes before close | Cancel and return escrow, no alternate silent winner | MK-10 |
| T19 | No bidder or unbid cancellation permitted | Expire/cancel, owned player retained, no charge | MK-13 |
| T20 | Attempt cancellation after binding bid | Reject ordinary seller cancel; staff exception audited | MK-13 |
| T21 | Release with no bids/full roster, then retry | Irreversible one removal, zero proceeds, historical ID | MK-14 |
| T22 | Release nonowned/locked/last keeper or roster below16 | Reject, no changes | MK-14 SQ-10 |
| T23 | Sold/released/retired player link | Authorized historical read-only view | PC-10 PC-11 |
| T24 | No comparable sales, watched auction sold | Low-confidence/unavailable valuation; historical detail | MK-06 MK-11 |
| T25 | Repeated peer pair, price anomaly, system lots | Private flag/review; disclosed real listing type | EC-12 MK-17 |
| T26 | Academy/scout offer duplicate acceptance or expiry | At most one offer/eligible cost/slot, no reroll | MK-19 MK-20 PC-09 |
| T27 | XI includes duplicate, nonowned, missing keeper/five bowlers | Reject with reason and legal fallback suggestion | SQ-03 |
| T28 | Future lineup player sold or retires | Flag and revalidate/fallback; active snapshot unchanged | SQ-05 PC-03 |
| T29 | Last role retires, insufficient bench | Minimal nontradable safety cover, no extra grants | SQ-10 |
| T30 | Train same player concurrently/from 2 owners in same week | One per player/week, global across ownership | PC-02 |
| T31 | XP threshold/potential and four-week cap reached | Exact cap, no paid boost, no-op disclosure | R-10 PC-01 |
| T32 | Age leap (multiple cycles) while listed/live | Deferred then catch-up once per owed cycle; archival intact | R-11 PC-03 |
| T33 | Multi-league form/fitness/experience sample | Bound global growth and local readiness, no membership penalty | PC-05–PC-07 |
| T34 | Opponent report with sparse data/private plan | Caution/no-data, no strategy or seed leak | MT-01 |
| T35 | Toss not attended/late/duplicate choice | One toss, approved saved default, no reroll | MT-03 |
| T36 | Valid safe/balanced/attack/defend modes | Journal final choice and feasible legal effect | MT-05 MT-06 |
| T37 | Choose previous bowler or infeasible quota | Reject and retain prior valid command | MT-06 |
| T38 | Submit/revise action at same decision window | Last valid revision effective; late revision rejected | MT-09 TP-06 |
| T39 | Multiple rules match/undefined required-rate/invalid player | Deterministic priority and legal fallback reason | TP-03–TP-07 |
| T40 | Disconnect both managers; reconnect midway | Match progresses using approved fallback; exact snapshot/seq | MT-09 MT-10 |
| T41 | Impact attempts twice/remove active batter/keeper/impossible quota | Invalid attempts atomic, legal use once | MT-07 |
| T42 | Wides/no-balls, free hit, byes, leg byes | Correct legal balls/extras/scorecard; documented exclusions | MT-11 MI-01 |
| T43 | Ten wickets or chase target reached early | Match terminates exactly, correct margin/NRR | MT-11 LG-11 |
| T44 | Regular tie | One each; no playoff tie-break or duplicated payout | MT-12 |
| T45 | Playoff tied, previous batter dismissed/bowler used | Legal nomination/order; bounded repeats/replay | §8.3 |
| T46 | Worker failure midway over/result | Recover checksum/sequence; no duplicate event/reward | MT-13 NF-03 |
| T47 | Scorecard/replay across engine upgrade | Same historic result, no future seed/state leaked | MI-01 MI-07 NF-03 |
| T48 | Compare scorecard phase and career aggregates | Events reconcile, zero denominators dash, no invented catches | MI-01–MI-04 PC-10 |
| T49 | Fixture result review with tactical change | Explain actual observed event, not guaranteed counterfactual | MI-05 MI-06 |
| T50 | Practice repeatedly | No ranked/CR/reward farming | MT-15 |
| T51 | Create/join 4/6/8/10 leagues including >3 memberships | No personal cap, valid capacity/cadence | LG-01 LG-04 |
| T52 | Simultaneous last-slot join | One success/hold, rejected user charged zero | LG-04 EC-02 |
| T53 | Invalid/expired/private invite or outsider read | No private info or charge; valid token rechecked | LG-08 |
| T54 | Duplicate join/payment receipt timeout | Same membership/hold idempotently | LG-04 EC-02 |
| T55 | Recruiting member leaves then joins another | Hold released precisely, vacancy opens | LG-06 EC-04 |
| T56 | Recruiting never fills/organizer leaves/no members | Timeout/cancel, role succession/rotate, all holds released | LG-06 LG-07 |
| T57 | Modify fee/capacity/cadence after commitment | Reject rule edit, show frozen version | LG-05 EC-05 |
| T58 | Full league but start worker crashes after fee capture | Recover atomic/consistent start or refund, no double debit | EC-03 NF-02 |
| T59 | Round robin sizes 4/6/8/10 | 6/15/28/45 unique regular fixtures, exact schedule and playoffs | LG-11 |
| T60 | Equal points, display-rounded NRR equal | Full precision, wins/fallback deterministic | R-16 LG-11 |
| T61 | 20/100 memberships overlap and later transfer | No forced cap; independent snapshot/fallback, bounded delay, no lock starvation | §10.2 |
| T62 | Same player appears in independent fixture snapshots | One ownership; stats attributed correctly, capped progression | §10.2 PC-07 |
| T63 | Owner active withdrawal/ban/deletion mid-season | Published neutral policy, preserve history/fees, no leak | LG-12 ID-07 |
| T64 | Platform-caused cancellation post-start | Approved refund once, no champion/league reward | LG-13 EC-04 |
| T65 | End season, rematch, repeat request | One title/reward, archived season, opt-in new fee/no reset | LG-14 CL-04 |
| T66 | Daily/weekly coin reward and 28d league cap reached | Full result/title, exact approved eligible reward/cap reason | EC-09 EC-10 |
| T67 | Ranked placement/promotion/inactivity/collusion | Consistent published progression; no custom cap | RK-01–RK-07 |
| T68 | Zero available CR or all funds reserved | Clear distinction, no purchase pressure, no charge | CL-02 EC-06 |
| T69 | 28-day grant at 690/700/above700 balance | 10/0/0 if eligible, no accumulated grants | R-12 |
| T70 | Dormancy, scarcity, full roster, low/no cosmetic spending | Reconciled ledgers; guardrail review and documented remedy | §11.4 |
| T71 | Cosmetic purchase duplicate/insufficient/offline | One debit/item, no processed false success | MN-02 |
| T72 | Equip unowned, duplicate category, change/default | Deny unowned, one equipped per category, appearance only | CL-09 |
| T73 | Optional ad fails or repeated/unverified callback | No false/extra reward; user can dismiss | MN-03 |
| T74 | IAP pending/cancel/restore/refund/chargeback | Verified idempotent inventory/ledger, no CR impact | MN-04 |
| T75 | Public profile/access or account delete | No wallet/seed/credentials/plan/private invite exposure | CL-03 ID-07 |
| T76 | Friend/block/expired invite, abusive name/report | Privacy-aware state, case receipt and appeal | SO-01 SO-07 |
| T77 | Many notifications/quiet hours/expired item | Group, dedup, deep link historical state | SO-06 |
| T78 | Retired player played for 3 clubs, Hall of Fame | Correct split/snapshot and nomination eligibility | CL-08 PC-10 |
| T79 | Alliance officer leaves or cup unfinished | Succession and published cancellation policy; no shared money/owner | SO-08 LG-18 |
| T80 | Advanced salary shortfall, sponsor expiry, no supporters | Safe recovery, no negative balance/forced payment | EXP-05–EXP-08 |
| T81 | International appearance overlaps club fixture | Legal snapshots, attribution and caps | LG-19 EXP-09 |
| T82 | Home no match/next/live/multiple and Leagues no global header | Correct contextual primary action, five tabs, no global fixture list on Leagues | S06 S21 D-04 D-05 |
| T83 | 320/360/390/430/desktop, long names, 200% zoom | No clipped action, keyboard focus/contrast, responsive hierarchy | NF-09 §13.5 |
| T84 | Slow network, stale state, request timeout then retry | Read-only freshness/pending receipt; same key, no duplicate | NF-02 NF-09 |
| T85 | Refresh realtime list while form editing | No lost input/filter, current server validation | MK-01 §13.5 |
| T86 | Forged API, spectator subscription, role escalation | Authorization denial and audit, no hidden data | NF-01 NF-08 NF-11 |
| T87 | Backup/restore active fixtures with bid+fee holds | Exact ledger/ownership/fixtures/event checksums and no duplicate job | NF-10 |
| T88 | Engine/policy migration while match/auction/league active | Pinned old version; new future policies only | NF-03 R-05 EC-05 |
| T89 | Remote 1,000-client contention and worker/backpressure | No integrity failures, target measured latency or explicit degraded state | NF-04 NF-05 NF-07 |
| T90 | Account-wide XP/milestone repeat and paid cosmetic | One-time/capped progress, no purchased advantage | GX-06 GX-07 |
| T91 | Unfinished tournament or severe outage past deadline | Published recovery/fee/replay policy; no arbitrary winner | LG-13 NF-06 |
| T92 | Owner compares real responsive screens against approved assets | Exact asset/version signoff, no dummy values or copied third-party assets | §13.4 §13.5 |

## 17. Analytics, product validation and launch gates

### 17.1 Event instrumentation

Schema: event ID, authoritative or client origin, UTC time, pseudonymous manager/club, session, feature/flow, object ID, policy/engine/app version, outcome/reason, correlation/request ID where applicable; minimization/retention review. Server events authority for finance/competition; client events for usability, never duplicate count from retries. No private playbook/personal credentials in analytics.

| Objective | Events / measures |
|---|---|
| Activation | onboarding_started/completed, starter_allocated, XI_saved, tutorial_started/completed/skipped, first_eligible_match, first_auction_inspected, first_fee_join |
| Marketplace | listing_view, compare, fit_view, bid_attempt/accepted/outbid, listing_close, sale/expiry/cancel, supply role bands, price/affordability/holds, transfer_review |
| Strategic engagement | plan_saved, condition_preview, effective_mode/live/offline, match_prepared, match_final, tactical_review, training_applied/noop |
| Competitions | league_created/join/leave/start/cancel/complete, fee_hold/capture/release/refund, overlap/reschedule, specific failure reason, ranking progress |
| Legacy/social | milestone_awarded, records/trophy_view, qualified invite/challenge, friend acceptance, report/appeal, recovery |
| Economy/business | server ledger buckets and guardrails, eligible reward vs cap, optional ad opt-in/verified, cosmetic purchase/restore, infra cost and support load |
| Reliability/UX | latency histogram, queue lag, request replay/conflict, disconnect/reconnect, task failure, accessibility issue, reconciliation discrepancy |

### 17.2 Metrics and definitions

Activated manager = verified club + starter roster + valid XI + at least one meaningful accepted strategic action. Retention measured by meaningful return (not passive push), D1/D7/D30 relative UTC cohort; report separately for newly activated, returning and paying/nonpaying. Core active DAU/WAU counts unique managers. Auction completion = settled eligible listings / closed listings with valid bid, plus overall sell-through. Affordability/price metrics §11.4. League fill rate and median/95p time-to-fill; fee-block rate = otherwise eligible join attempts denied solely for affordability / otherwise eligible join attempts; distinct-user variant. Match completion = official valid results / due fixtures, report cancelled/replayed separately. Track overlaps, average/p95 schedule deviation, prepared-offline performance vs attended corrected for skill, party churn and abuse. No vanity score as proof.

| Gate | Required evidence |
|---|---|
| Usability | Proposed ≥80% representative first-time users complete setup, legal lineup and tutorial unassisted; ≥80% correctly explain max bid/holds and fee/refund. Measure median time vs proposed 5-min first-decision goal. No critical usability blockers. |
| Strategy | Calibrated legal T20, heldout comparisons and paired tactical robustness; live/offline equity study; no universal trivial always-attack winner; skill matters longitudinally. |
| Economy | New rule Monte Carlo and cohort observations; §11.4 guardrails, fee fairness, capped rewards, no negative balance/duplicate ownership/charges. |
| Competition | Full lifecycle for all formats, overlap/100 memberships stress, no hidden cap, bounded schedules, cancellations and refunds accepted by owner. |
| Retention | Instrument D1/7/30 and qualitative reasons; do not fabricate target/observations; define go/no-go goals after baseline closed cohort and product owner review. |
| Technical | All applicable P0/P1 acceptance cases executed, zero unresolved P0/P1 integrity/security defects, remote load and recovery validated, mobile real-device/accessibility signoff. |
| Commercial | Optional only after verified receipts, compliance review, measured revenue/cost and no competitive parity degradation. |
| Launch | Owner confirms approvals in §18, all feature flags correct, operations/support/privacy readiness, no demo mutations exposed; rollback rehearsed. |

Experiments: comparison compact vs expanded; valuation confidence comprehension; simple vs conditional plans; role/phase matchup balance on matched seeds; current vs candidate fee and reward caps; 364d/84d/56d career cycles; simultaneous snapshot vs serial calendar; reputation/retention; mobile and desktop network-loss usability; fairness by age/role/new vs established manager. Compare changed policies against identical seeds/fixtures when possible, report sample and uncertainty, no guarantee of superiority.

## 18. Decision register — proposed defaults and approval gates

These are not questions for Claude to decide silently. The PRD provides actionable test candidates, but user/owner signoff remains required before each material activation.

| Decision | Recommended testable default | Approval gate / owner |
|---|---|---|
| D09 Fee currency/amount | Earn-only CR, 10 CR candidate vs 5/15; no user-created fee variation | Owner + economy; affordability/retention stress before P1 |
| D10 Fee hold/withdraw/refunds | Hold on join, capture start; prestart return, no refund voluntary active leave, provider-caused cancelled league refund, organizer same fee | Owner + game/economy/ops; T52–T65 |
| D11 Unlimited scheduling | Independent fixture snapshots for overlaps, ≤24h deviation target, attendance optional; remove live transfer lock only after snapshot regression | Owner + engineering; T61/62/89 |
| D12 League rewards | 1,000 Coins/rolling 28d candidate vs 500/2,000; cap currency not titles | Economy; new issuance model & comprehension |
| D13 Recruiting/invites/sanctions | 7-day expiry + one 7-day consented extension, 72h invite, deterministic succession; autonomous resigned team, published ban/delete/no-contest policy | Owner/ops; private abuse and cancellation testing |
| D14 Starter resale | 28-day starter lock candidate vs no lock; preserve legal release | Economy; liquidity, new manager abuse validation |
| D15 Career/XP/form/fitness | Retain 364d until 84d/56d validated; per-player existing training cap, proposed bounded competition readiness and global qualification budget | Game/economy/engine; no membership penalty |
| D16 New engine choices | Conditional playbook limits 12 × 3, legal precedence; prep 60s, toss 15s, break 20s; two failed fixture replay escalation | Owner + engine; paired calibration and usability |
| D17 Hidden talent / academy | Potential bands and constrained intake, exact ranges/cost/cadence only after value & supply tests | Economy/game, P2/P3 |
| D18 Ranked | Four illustrative divisions, 8 teams/2 rounds weekly, 5 qualifying placement matches, top/bottom two movement; single standardized season entry separate from unrestricted custom leagues | Product/game population & fairness validation |
| D19 Manager progression | Milestones and bounded verified XP, no competitive unlocks | Product/game; anti-farm tests |
| D20 Visual assets | Exact approved references plus authorized fonts and icons; provisional tokens not exact samples | Product/design real device side-by-side signoff |
| D21 Commercial | Optional fixed-price cosmetics, rewarded ad cap candidate 3/day; no paid CR/entry/power | Owner/policy & platform; verified integration |
| D22 Advanced systems | Academy, alliances, stadium/pitch, fan/ticket/salary/sponsors and international independently gated; joint recurring economy | Owner/economy/game/social moderation & calibration |
| D23 Production SLO | §15 proposed measurable SLOs/capacity; budget, geography and legal/privacy review | Engineering/ops staging evidence |
| D24 Launch success & retention | Cohort baseline and threshold review, actual player evidence, no self-declared 10/10 | Product owner/QA |

## 19. Implementation roadmap and team instructions

| Milestone | Deliverable and sequencing | Acceptance |
|---|---|---|
| M0 | Review PRD, source code, assets and decision register. Create requirement-by-requirement implemented/partial/missing/deferred mapping. Freeze V3 regression baseline and design references. | Owner scope and IDs signed; migration plan and unresolved gates |
| M1 | Reliable production architecture identity, domain data/schema/ledger/holds, auth, asset/UI tokens; preserve engine and existing market logic; staff ops | T01–T32 and integrity/security baseline |
| M2 | Vertical slice mobile/desktop: onboarding, market, squad, default plan, league, simulated match, result, release/wallet | End-to-end task and deterministic replay |
| M3 | Signature P1: compare/fit/value, conditional tactics, match analysis, careers/legacy, notices, accessibility | Playtesting/game balance, no P0 blockers |
| M4 | New league fee/snapshot concurrency/caps and transition migration after approvals | T51–T70, cohort economy and remote scheduler tests |
| M5 | Closed beta with real managers; reconcile design assets, history, recovery, moderation, optional cosmetics inventory | Instrumented metrics, candidate thresholds, real device results |
| M6 | Public candidate with readiness audit, security/restore and controlled rollout/feature flags; fee and concurrency gates passed | All P0/P1 gates, no integrity defects, owner approval |
| M7 | P2 ranked/scouting/careers/social/reputation and optional commercial tests, each independent | Stage feature gates |
| M8 | P3/P4 advanced franchise/community/international/recurring economy | Separate budget, balance, privacy and demand decisions |

**Claude implementation contract:**
1. Do not rewrite validated V3 systems recklessly. Read FINAL_BUILD_SPEC.md, SCREEN_SPEC.md, AUDIT_V2.md, TECHNICAL_SPEC.md, engine.py, server.py, economy_policy.py and tests. Treat older V1/V2 values as historical; v2 PRD decisions and V3 actual baseline govern.
2. Implement in small vertical slices. Maintain stable IDs, policy versions, schema migration/backfill, automated tests and support for old active versions. Never hard-code the screenshot data or expose demo commands.
3. Provide architecture, inventory of existing functions vs gaps, API/data contracts, component/state inventory and test plan before changes. For every delivered requirement present file/change references, exact test results, known limitations; never claim complete or 10/10 merely from mockups.
4. P0/P1 must show a functioning multi-user loop, not static screens. Preserve all 50 baseline screens and added tasks (routes may merge), error recovery, realtime and mobile/desktop usability. Use approved original asset versions. No unauthorized copyrighted assets.
5. Respect all C/B decisions. For R/G decisions, use candidate defaults only in controlled testing with explicit flags and no silent production activation. Ask owner where approval needed. When a change affects multiple systems, update rule/fee/reward/roster/UX/test dependencies together.
6. Never introduce a hidden league membership cap, paid competitive mechanism, forced ad, artificial social activity, automatic competition renewal, nonconsensual payment or backend data leak.
7. Report scope delivered, deferred, blocker, failure and evidence honestly. Keep operations and QA involved before public.

## 20. Original-to-revised feature traceability and audit closure

This matrix covers the recovered prior original vision, V3 contract, revised pillars and additional historical-genre research items. It does not assert that every proposed expansion is owner-approved for launch. Link each to requirements, screens and stage.

| Feature / source intent | Requirements | Screen IDs | Stage |
|---|---|---|---|
| Persistent franchise, equal starting opportunities | ID-01/02, R-01–03, GX-01 | S01–S06 S40 | P0 |
| Original live social auctions, unique players, transfers, escrow | MK-01/03/08–18, R-04–09 | S08–S14 S55 S76 | P0/P1 |
| Market Intelligence/shortlist/comparison/squad suitability | MK-02/04–07/11/16, SQ-02 | S51–S54 S09 | P1 |
| Hidden talent/youth scouting | MK-19/20, PC-09 | S56 S57 | P2/P3 |
| Full squad/lineup/batting order/Impact | SQ-01–10, MT-07 | S15–S20 S34 S59 S60 | P0/P1 |
| Player careers, weekly skill/age/retirement | PC-01–04/10/11, R-10/11 | S16 S17 S58 | P0/P1/P2 |
| Form, fitness, experience, captain/keeper | PC-05–07, SQ-07, MT-16 | S58 S59 | P2 |
| Academy/mentorship | PC-08/09 EXP-04 | S57 | P3 |
| Tactical match, offline parity, live decisions | MT-01–16, TP-01–10 | S29–S37 S61/62/67/84 | P0/P1 |
| Match Intelligence, scorecards/replay, statistics | MI-01–09, PC-10 | S36/37/58/68/69 | P1/P2 |
| Flexible leagues, friends and invitation | LG-01–16 SO-02 | S21–S28 S63–65 | P0/P1 |
| Unlimited membership, joining fee and no global fixtures | D-02–05 EC-01–06 §10.2 | S21–26 S63/84 | P1/G |
| Ranked divisions/promotion/relegation/leaderboards | RK-01–07 | S66 | P2/G |
| Manager progression/reputation/unlocks | GX-05–07 ID-08 CL-11 | S71 S83 | P2 |
| Club identity, wallet, customization, history/trophies | CL-01–10 MN-02 | S38–S42 S70/72/73/76/77 | P1/P2/P3 |
| Social rivals/friendlies/challenges | SO-01–07 LG-17 | S07 S70 S74 S75 S85 | P1/P2 |
| Fan/supporters, stadium/pitch management | EXP-01–03 EXP-05 | S78 S80 | P3/P4 |
| Salaries, contracts, ticket/sponsorship income | EXP-05–08 MN-05 | S45 S80 | P4/G |
| Alliances/community and youth cups | SO-08 LG-18 | S79 | P3 |
| International World Cup-like representative tournament | LG-19 EXP-09 | S81 | P4/G |
| Separate CR/Coins, fair progression, ads/cosmetic revenue | R-12/13/19–21 EC-01–14 MN-01–07 | S41–S46 S63 S76 | P0/P1/P2/G |
| Reusable original UI, header/nav/background effects | D-05/06 §13 | All screens and assets | P0/P1 |
| Support, moderation, security, recovery + ops | ID-06/07 SO-07 NF-01–12 | S47–50 S82 S85 | P0/P1 |

### 20.1 Audit-to-fix checklist (document-level, not game implementation)

| v1.0 audit deficiency | v2.0 resolution | Remaining dependency |
|---|---|---|
| No complete source traceability or status | §2, §20; explicit state/priority per feature and stable IDs | Owner review |
| Missing exact mechanics and contradictions | §4 canonical rules incl feeder duration, release, training cap, bid and reward parameters | Test code and gated changes |
| Social auction/scouting and price intelligence thin | §6 detailed requirements and examples | Market liquidity/sample validation |
| Squad, progression, lifecycle insufficient | §7 attributes, role readiness, training, retirement, career stats | Calibration |
| Toss/innings/live vs offline/scorecard gaps | §8–9 explicit state, rule interpreter and analytical constraints | Timing and engine calibration |
| Unlimited shared roster/currency risk | §10–11 snapshot and fee/refund/reward candidate contracts | D09–D13 approval and load/economy beta |
| Ranked/manager legacy/expansion vague | §10.3, §12 full purpose and boundaries, release gates | Separate expansion decision |
| Original 50 screens only referenced | §13 50 preserved, 35 additions, UI visual/interaction spec | Exact assets/real devices |
| Weak technical/edge acceptance | §14–16 data/API/NFR, 92 named scenarios | Implementation and test evidence |
| Metrics/business/release inadequate | §17 measurable instrumentation/gates, §18 approvals, §19 roadmap | Real-player evidence and owner signoff |

## 21. Source materials and validation limitations

Primary existing sources (workspace, dated 30 December 2026): `cricket-manager/FINAL_BUILD_SPEC.md` V3, `SCREEN_SPEC.md` original 50 tasks, `AUDIT_V2.md` acceptance contract, `TECHNICAL_SPEC.md`, `engine.py`, `server.py`, `economy_policy.py`, `web/app.js`, `calibration-validation.json`, `tactical-validation.json`, `role-economy-validation.json`, `test-results.txt`. Existing 30 automated local tests reported passed in V3 artifact; prior synthetic calibration and local concurrency/restore results are not rerun here. V1 PRD and subsequent comprehensive audit were direct consolidation sources. Prior product discussion recovered original positioning, live social auctions, hidden talent, private competition, rivalry and lifetime club; revised six pillars and expansion list; user changed unlimited leagues/fees and visual navigation.

Historical genre references retained from v1.0 for functional context, not reproduction: Hitwicket developer May 2016 announcements (https://hitwicketblog.wordpress.com/2016/05/), historical interview (https://yourstory.com/2016/05/hitwicket-growth-story), older January 2014 guide (https://hitwicketguide.wordpress.com/2014/01/28/official-game-guide/). These sources were not newly browsed for this revision; no new claims about current competitors. Calibration provenance: Cricsheet (https://cricsheet.org/license/) and dataset/analysis bundled in V3; retain license/aggregate documentation, not protected game assets or real-player identities. User-provided art references are the authority for BOUNDARY's original interface; exact source files/version approvals where not confirmed are a remaining design freeze task.

**Document completion standard:** all recovered original and revised feature territories have a defined requirement, stage, scenario and dependency. Outstanding quantitative proposals are explicit, not hidden. Product superiority and a 10/10 playable game cannot be established from a PRD alone. Complete owner approval, production implementation, playtesting, economy tuning, accessibility/security verification and rollout gates before claiming release readiness.

**End of BOUNDARY Master PRD v2.0.**
