**V3:** FINAL_BUILD_SPEC.md, cricket-baseline.json, calibration-validation.json, role-economy-validation.json and tactical-validation.json supersede older numerical values and release statuses.

# Boundary — Mobile product design specification V2
**Read AUDIT_V2.md for the revised 50-screen acceptance contract and latest audit status.**
Status: P = interactive prototype route or section, D = proposed design only. All production states still require usability and accessibility testing. Portrait-first 360–430 px; desktop stays centered. Dark match-management dashboard, green accent, amber live markers, tabular score numerals. No real team names/logos, real athletes or third-party game assets. The provisional brand is replaceable.

## Navigation and task hierarchy
Persistent destinations: Home, Market, Squad, Leagues, Club. Match Centre is contextual from Home or fixture; it retains the live status and pending decision when returning. Wallet accessed from balances/Club. Use one primary CTA per task; never force a user out of a live decision to view a store or ad. Default to nearest meaningful action, not generic promotional cards. Keep credits and coins visually and verbally distinct.

## Screens and interactions
| No. | Screen / status | Layout and primary action | Empty/error/edge state |
|---|---|---|---|
| 01 | Welcome / D | Explain manage, bid, compete; continue as guest or sign in | Network unavailable: retry, no fake progress |
| 02 | Sign-in / D | Email/phone or platform auth; continue; consent and age eligibility | Duplicate account, expired code, rate limit, recovery |
| 03 | Franchise setup / D | Name, city, crest preview; create | Name moderation, unavailable name, no duplicate franchise |
| 04 | Starter squad / D | 18 balanced fictional players; show roles, 400 credits; accept | Allocation retry idempotently, no ability to reroll for rarity |
| 05 | Tutorial match / D | Guided over, select tactic, explain consequence and uncertainty | Resume at last step, skip, never grants competitive advantage |
| 06 | Home / P | Live/next fixture, prepare XI, team stats, market and calendar | No league → discover, no match → practice/tutorial |
| 07 | Activity and notifications / D | Outbid, match reminders, completed transfer, rewards; open original item | Deleted/expired target → historical receipt; settings and quiet hours |
| 08 | Market / P | Global listings, search, role/age/price filters; inspect player | Empty results, refresh stale prices, show countdown server timestamp |
| 09 | Player listing detail / P | Rating, potential, attributes, price, timer, reserve status; enter maximum | Sold/expired, own listing, insufficient funds/slot; show reason |
| 10 | Bid confirmation / P | Private max, current price, escrow amount, binding transaction | Conflict refreshed, pending request retry same id, no coin conversion |
| 11 | My bids / P | Leading bids and reserved credits; follow listing | No bids → browse; outbid → release, retain receipt in production |
| 12 | Sell player / P | Select owned player, reserve preview, 5% fee; confirm | Minimum 16, keeper/bowler balance, already listed, live transfer delayed |
| 13 | My listings / P | Timer, status; open listing | Pending settlement until live match clears; no unilateral cancellation once bid placed |
| 14 | Transfer receipt and history / P | Buyer/seller notification, amount, fee, owned player link | No history, canceled/pending reasons, escrow release |
| 15 | Squad / P | Role-grouped players, ratings and age; player detail | Invalid roster highlights needed role; never trap user behind paywall |
| 16 | Player profile / P | Attributes, age/potential, role, progress; training or list | Retired/sold link becomes read-only historical profile |
| 17 | Training / P | Select weekly skill focus; progress outcome | Cap reached, applied this week, no purchasable boosts |
| 18 | XI / P | Choose 11 and 5 substitutes with role validation; save | Warn for missing keeper, fewer than five bowlers or overlaps; fallback valid XI |
| 19 | Batting order / P | Drag/drop or move buttons; role badges; save ordered XI | Touch keyboard alternative; reject invalid ID or duplicate |
| 20 | Offline tactics / P | Batting and bowling intent, manual/adaptive Impact plan; save | Fallback balanced/adaptive; expose last saved timestamp and next fixture |
| 21 | Leagues – mine / P | Active, recruiting, completed; resume nearest fixture | No leagues → discover or create |
| 22 | League discovery / P | Public recruiting rooms, capacity, frequency; join | Full, duplicate, max 3, eligibility mismatch; never pay to join |
| 23 | Create league / P | Name, 4/6/8/10 teams, public/private, frequency, playoff toggle; create | Invalid parameters, max concurrent leagues; private invite code supported |
| 24 | Invite and waiting room / P | Invite code/link, member list, start date preview, rules | Expired code, full room, timeout, commissioner leaves; reissue/transfer |
| 25 | League overview / P | Status, standings, upcoming fixtures, champions; open fixture | Recruiting not scheduled; season completed CTA new season |
| 26 | Full calendar / P | Fixture cards, round, scheduled time, local timezone | Overlap → stagger; canceled/rescheduled notice; production reminder opt-in |
| 27 | Points table / P | P/W/L/T/NRR/Pts, highlight own club | No matches yet: all 0; audit tie-break; filter regular season only |
| 28 | Playoffs bracket / D | Seeded semifinal/final bracket or top-two final | Awaiting qualification and tie resolution; do not reveal future winners |
| 29 | Pre-match lobby / D | Pitch summary, match rules, projected XI, deadline; confirm | No lineup → validated fallback; offline manager still competes |
| 30 | Toss / D | Display toss and strategy select with deadline | Offline uses saved preference; server-generated toss; no rerolls |
| 31 | Live match / P | Score, legal overs, target, required rate, recent balls, command panel | Opponent offline uses plan; network reconnect to authoritative snapshot |
| 32 | Batting tactical decision / P | Safe/balanced/attack/adaptive, next batter preference; queue | Wrong phase/late action rejected, not replayed after deadline |
| 33 | Bowling tactical decision / P | Legal bowlers only, remaining quota, intent; queue | Previous over bowler disabled; no quota → fallback legal candidate |
| 34 | Impact substitution / P | Incoming bench + outgoing XI; preview eligibility, confirm once | Active batter cannot leave, keeper/remaining balls constraints; no second use |
| 35 | Innings break / D | Score summary, target, strategy review; set second-innings plan | Timer expiry uses saved plan; no extended unilateral pause |
| 36 | Live scorecard / P | Batter score, deliveries, score history | Completed immutable score; production bowling scorecard/filters |
| 37 | Result and review / P | Winner, margin/score, reward, next fixture | Tie, Super Over/replay exceptional handling; no duplicate reward |
| 38 | Season results / P | Champion/top finishers, fixtures and coins; dashboard | No automatic team reset or forced retention release |
| 39 | Archived seasons and club history / D | Season timeline, titles, rivals, career player stats | No prior seasons; one permanent club per manager |
| 40 | Club profile / P | Permanent identity, cosmetics owned, championship count | Empty trophies; personalize without competitive impact |
| 41 | Wallet / P | Credits and coins as two separate ledgers; balances and activity | Escrow available vs reserved; restore from server, never client arithmetic alone |
| 42 | Cosmetic shop / P | Jersey/crest/frame/score/stadium theme, preview, price; buy | Already owned, insufficient coins, offline; equip selection supported; preview pending |
| 43 | Buy coins / D | Fixed transparent bundles, platform checkout, restore purchases | Cancel, pending, chargeback, verified receipt; no competitive conversion |
| 44 | Earn coins / D | Optional rewarded ad and eligible match/league coin rewards | Ad unavailable or unverified callback, daily caps, never interrupt match |
| 45 | Sponsorship / D | Clearly labeled optional sponsor inventory and club branding | No inventory, inappropriate creative, opt out if required |
| 46 | Voucher / D | Separate promotional claim flow, eligibility and official terms | No prizes until legal/platform review; unavailable, expired, duplicate |
| 47 | Settings / D | Notifications, sounds, language, reduced motion, accessibility, privacy | Save/retry; account export/delete requests |
| 48 | Help, report, sanctions / D | Report abuse, suspicious bids, match issue; appeal and history | Evidence immutable, reason codes, no public shaming |
| 49 | Economy lab / P (dev only) | 52-week simulated credits issuance/burn, price and balance | Not a player screen in production; flag synthetic results |
| 50 | Admin operations / D | Queue health, economy aggregates, fraud alerts, idempotent remedy | Role-based access, audit trail, no arbitrary currency edits |

## Critical UI details
- Match score fixed to top; tactics and choices above fold. A queued command is acknowledged separately from its eventual application; deadline is server time. Do not hide loss, substitution invalidity, or uncertainty.
- Trade UX explicitly displays bid maximum versus public price. Leading reserves maximum; other managers see only public price. Bid confirmation is binding, with no pay-to-win shortcut.
- Every state: loading skeleton or status, offline cached read-only, mutation pending, error actionable, success receipt. Polling demo currently excludes screens where forms are being edited; production subscriptions should update relevant data without destroying inputs.
- Accessibility design target: AA contrast, 44px touch targets, keyboard navigation, visible focus, explicit form labels, no reliance on color alone, numeric formatting/local time, reduced motion, announce match events on demand rather than every ball. These are design requirements, not certified prototype results.
- Production asset direction: original vector crests and jersey templates; no third-party marks without authorization. Use progressive disclosure and a sparse dashboard rather than a dense spreadsheet.
