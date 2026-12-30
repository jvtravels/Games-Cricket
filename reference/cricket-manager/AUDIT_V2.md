**V3:** FINAL_BUILD_SPEC.md, cricket-baseline.json, calibration-validation.json, role-economy-validation.json and tactical-validation.json supersede older numerical values and release statuses.

# Boundary V2 — Pre-production audit and engineering gates
30 December 2026 | Original fictional T20 franchise manager | No public deployment

## Decision
Proceed to final-game engineering using this prototype as a rules/reference implementation, not a launch-ready service. V2 fixes concrete logic defects and defines all remaining screen acceptance criteria. All ratings are withheld until evidence exists. Do not interpret completed code as calibrated gameplay or validated product-market fit.

## Defects, correction, evidence
| Area | Finding in V1 | V2 correction / residual |
|---|---|---|
| Match | Fielding and composure had no probability effect | Apply fielding and pressure-sensitive composure to weighted outcomes; still synthetic |
| Match | Attack vs defend bowling was mostly wicket modification | Explicit risk/reward changes to dots, boundaries, wickets and accuracy-driven extras; tune against real distributions |
| Match | Fallback XI could lack required bowlers; tailenders could precede finishers | Fill bowling quotas before general selection and role-sort automatic XI |
| Match | Invalid command could partially mutate state | Transactional copy of explicit engine command; invalid command leaves original unchanged |
| Match | Rounded net run rate could mis-rank | Sort unrounded NRR; display rounded only |
| Match | Tactic submission could hit wrong over or completed match | Sequence / server deadline checks, own queued command in response |
| Match | Playoff replay could strand league | Reschedule unresolved tie; attempt log still required in production |
| Match | Super Over simplified and not true two-striker simulator | Three automatic nominees, two wickets, legal deliveries, strike rotation, extras/free hits and chase stop now implemented. Side nomination and repeated-tie restrictions still need official rules calibration and validation. |
| Match | No innings pause, live toss, ball streaming or complete dismissal taxonomy | Specified gates: simplified rules explicitly disclosed; do not market as fully regulation-accurate until validated |
| Players | Aging disconnected, retirement no route | Calendar-based 364-day aging, decline, retirement archive and nontradable academy safety replacement when XI invalid |
| Players | Full squad could not free a slot without sale | Permanent uncompensated release, validates remaining XI/bench and locks |
| Players | Training spam risk | Once per player/calendar week retained; skill/potential caps and immutable match snapshot |
| Economy | Simulated purchases silently discarded players | Explicit add/remove under roster range 16–22; voluntary release modeled, no invented sale proceeds |
| Economy | No inactive balances, full squad, coin sink | Five scenarios including high churn and low cosmetic spend, track both ledgers, inventory uniqueness and dormant balances |
| Economy | Supply can overshoot available roster slots | Adaptive simulated supply capped by eligible roster slots; live feeder simpler, rotating six lots when depleted; do not enable adaptive policy before integration |
| Economy | Unbounded time grant absent in live server | Up to 100 credits every four-week cycle, capped at 1,000 before issuance, no retroactive stacking |
| Economy | Safety replacement could become abuse | Nontradable emergency player; further fraud analysis necessary |
| Market | Private bid details unclear | Own max only in API, scoped auction history, reservations unchanged |
| Market | Seller could become invalid after listing | Revalidate at settlement, cancel and release escrow if invalid |
| Backend | Duplicate request key could return unrelated result | Hash path/payload and compare on repeat; conflicting key rejected |
| Backend | GET read could be inconsistent across tables | Read transaction for snapshot |
| Backend | Private league and fixtures exposed to outsiders | Filter read model, private invite code visible only to commissioner, join endpoint |
| Backend | 10-team format could not be filled | Ten seeded demo managers; 45-fixture schedule regression |
| Backend | League organizer abandonment | Leave recruiting room, rotate commissioner and invite or cancel empty room |
| Backend | Playoff schedules ignored collision helper | Apply conflict stagger to playoffs |
| UI | No order editor, transfer history or equipment action | Add editable batting order, history, permanent release, cosmetics equip selection |
| UI | Unclear expiry or repeat submit | Queued/deadline state, stale-command refresh, single concurrent mutation on client |
| UI | Match spectator route opened wrong club | Live link limited to own fixture; spectator mode explicitly deferred |
| Security | Demo headers are impersonable | Loopback-only retained. Production must use verified authentication and role checks; release blocker |
| QA | Browser runtime not visually tested | JS syntax, HTTP checks and automated regression; device/accessibility test required |

## Economy stress-test interpretation
See economy-results.json for every value and seed. Simulated agents have a scalar skill instead of full role constraints, voluntary releases, churn/reactivation, and stylized match reward and purchase propensities. This is not an exact emulator of server events, market demand or monetization. Grant assumes all clubs including dormant, no ads or real-money coin sales. Fixed 5 unique cosmetics. Prices are system auction medians in final cycle. Churn is per four weeks, 8% reactivation assumption; default 1.5% churn. Backend uses six feeder lots after depletion, not simulated per-cycle supply. No automatic market tuning until observation.

Policy decision: keep both currencies strictly separate; free league entry; no purchase of roster, training advantage, credits or entry. Optional ads and coin purchases only after verification. Partner vouchers must not be linked to paid participation or a purchasable competitive advantage; external rewards require jurisdiction and store-policy review. No real-value claims in prototype.

## Screen-by-screen audit and revised acceptance contract
Legend: I = core interactive prototype route/section (not pixel-approved); S = specification only. Items after semicolon are explicit before-release tests. The original 50 IDs are retained. Screen 49–50 are staff-only in production. Several screens may share a route. No screen is deemed production complete without device UX testing.
| ID | Screen | Revision and acceptance |
|---|---|---|
|01|Welcome S|State manager-only game, no minigame; first action one CTA, no reward pressure.|
|02|Sign-in S|Account recovery, verified identity, consent, age and guest migration; no duplicate owner.|
|03|Franchise setup S|Moderated name, crest preview, uniqueness; one account cannot reroll starter team.|
|04|Starter squad S|Show roster balance and currency distinction; transaction idempotent after crash.|
|05|Tutorial S|One batting and bowling decision, before/after probability explanation; no permanent competitive bonus.|
|06|Home I|Next meaningful action, live fixture primary, clear two balances; no empty home dead end.|
|07|Activity S|Chronological actionable notices with retry/read state; deep links retain history.|
|08|Market I|Search then role/age/price filters, server freshness; refresh without losing filters.|
|09|Listing I|Show own max, public price, expiry, role and slot; sold/expired becomes read-only.|
|10|Bid confirmation I|Binding max, reserved funds and slot, final receipt; no duplicate or silent retry under new ID.|
|11|My bids I|Leading vs outbid, reserved balance; own max cannot be seen by rivals.|
|12|Sell I|Minimum squad/role validation, net fee preview and irreversible release distinction.|
|13|My listings I|Pending/settled/expired/canceled; clear active-match transfer delay.|
|14|Transfer history I|Historical auction status and price added; add player name and exact ledger receipt before release.|
|15|Squad I|Show roster capacity, keeper/bowlers, aging flags, release/academy indicator; validated fallback.|
|16|Player I|Age, skill, potential and attributes; add history of ownership/retirement and train availability.|
|17|Training I|Show current week eligibility and XP to threshold; distinguish no-op from upgrade.|
|18|XI I|Count 11 and five, exclude duplicate choices, role warnings inline; server validates and fallback visible.|
|19|Batting order I|Up/down ordering added; keyboard and screen-reader labels must identify player.|
|20|Offline plan I|Explicit saved mode, automatic Impact opt-in; version and timestamp, explain fallback.|
|21|My leagues I|Active/recruiting/completed, three-room limit, meaningful next task.|
|22|Discover I|Show public availability and cadence; private rooms hidden even in API.|
|23|Create I|4/6/8/10 T20 teams, no fee, cadence preview; reject at cap.|
|24|Invites I|Code sharing and join added, recruiting leave/commissioner rotation; add expiry/reissue, member moderation.|
|25|League overview I|Standings/fixtures, commissioner settings until start; no mid-season rule edits.|
|26|Calendar I|Local time plus timezone; avoid overlap, show reschedules, reminders opt-in.|
|27|Table I|Unrounded NRR ranking, displayed to 3 decimals, accessible header and tiebreak legend.|
|28|Bracket S|Top two final for 4 clubs, two semis for larger; clear qualification and tie/replay.|
|29|Lobby S|Eligible XI, pitch, deadline, preview; locked-at-start behavior explained.|
|30|Toss S|Server-authoritative toss, disclose current automatic rule; optional captain choice in final.|
|31|Live I|Pinned score, over decision deadline, queued and expired states; reconnect to exact version.|
|32|Batting choice I|Safe/balanced/attack/adaptive labels with tradeoff; next-batter preference, eligible remaining roster.|
|33|Bowling choice I|Quota and legal rotation from server; attack/defend tradeoff, no invalid selection.|
|34|Impact I|One substitution, active batter unavailable, keeper and bowling balance; preview legality before confirmation.|
|35|Innings break S|Score and target, bounded shared decision timer; server advances offline.|
|36|Scorecard I|Batting data and delivery history; add bowling, extras breakdown and filters.|
|37|Result I|Margin, reward eligibility and next fixture; replay/pending states, no duplicate reward.|
|38|Season result I|Champion and table; payout receipt by rank; nothing resets in club or roster.|
|39|Archive S|Immutable past leagues and team history; search, titles, career stats.|
|40|Club I|Permanent crest/name and trophy count, equipment selection; add visible application of item.|
|41|Wallet I|Available/reserved credits vs coins; receipt history and audit, never convert.|
|42|Cosmetic shop I|Equip owned items added; production preview, clearly identified noncompetitive effects.|
|43|Buy coins S|Verified store checkout, restore and refund; no in-game bypass or random pay-to-win.|
|44|Earn coins S|Optional capped ads with server callback, match/league receipts; never interrupt match.|
|45|Sponsors S|Consent/age-safe placement, disclosure, report inappropriate campaign; no performance advantage.|
|46|Voucher S|Separate strictly reviewed promotion workflow, explicit eligibility and terms; disabled until approval.|
|47|Settings S|Reduced motion, notifications, privacy export/delete; keyboard and assistive access.|
|48|Help/report S|Report transactions/abuse, appeal and status; no exposure of opponent private strategy.|
|49|Economy lab I|Developer only, display synthetic scenarios; live policy changes through audited admin approval.|
|50|Admin S|Role-based queue, fraud, backup restore, ledger reconciliation and reason-coded remedies; no silent edits.|

## Final build gates, order of execution
P0 (before public gameplay): complete official delivery and Super Over rule validation, statistical/tactical calibration, safe lifecycle adversarial tests, signed authentication and authorization, versioned command/notification protocol, idempotency key retained after request timeout, audit replay and restore, verified market grant/supply policy.
P1 (before closed beta): native/mobile design of all player screens, critical route UI interaction tests, private invitation expiry, recruiting timeout, season archive/rematch, accessibility, responsive layouts and real latency/reconnect/failure tests. Add no contest/replay policies and player career statistics.
P2 (before monetization): coin economy sink diversity and retention/engagement cohort tests, verified platform billing/rewarded callbacks, fraud and store/legal review, sponsor moderation and no paid-entry prizes. 
Target acceptance: deterministic event replay; zero invalid overs/negative balances/double ownership/duplicate rewards; fairness tested on matched seeds and varying strategies, role and age cohort distribution; load-test 1,000 concurrent bidding clients before scaling; user testing on real devices. Launch only when each gate has evidence. 
