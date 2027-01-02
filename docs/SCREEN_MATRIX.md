# 50-screen build matrix
This is a production contract, not an image mockup. Retain all V3 screen requirements; use original Boundary visual identity (provisional brand). Portrait-first 360–430dp, 5 tabs Home/Market/Squad/Leagues/Club, contextual match center and wallet. Shared design tokens (amended 2026-12-31, "Floodlight"): ink #0B0C12 background, #14161F panels, #F2F4FA text, electric cobalt #3D63F5 for selected states, links and focus with white text (#8FB0FF for cobalt text), championship yellow #FFD32D primary buttons with dark #061722 text and square corners (amended 2027-01-02 by owner), amber #FFB020 for Coins and dashed seam dividers (dark text on amber), coral red #D93A26 for live state only (white text), 6px data panels, no drop shadows (exception: cobalt glow on the one live or active item per screen, plus a 1px inner highlight on raised panels), condensed grotesque for scores and headings, system sans body; no green. Replaces the earlier navy/cyan/gold language. Routes 32/33/35 are saved preferences and policy only: the manager never controls individual deliveries; no color-only status, user may choose reduced motion and system large text. Use tabular score figures, accessible text labels, minimum 48dp Android target, clear focus, avoid nested scroll and heavy animations, keyboard-safe forms. Keep map of route IDs even for modal/feature-disabled screens, not 50 redundant pages. No decorative numbers or fake metrics. Every data route must have skeleton, empty, stale cached read-only, recoverable error, pending action, success, unavailable/permission and refresh behavior. Distinct balance icons/labels and primary CTA; updates must not discard pending inputs or move controls unexpectedly. Server-side errors actionable. For list rows use stable keys, virtualized list and cursor, never render entire global market. Store deadlines display locally but server owns cutoffs. No paid CTA overlay on live tasks. IDs correspond to V3 screen spec and audit.
| ID | Route / page | Main action and data | Acceptance / edge case |
|---|---|---|---|
| 01 | /welcome | Explain management-only; sign in or tutorial | one CTA, guest only isolated tutorial |
| 03 | /setup/club | Name/city/crest/create | normalized moderated input; retry same creation key |
| 04 | /setup/squad | 18 players, roles, welcome purse ₹40 Cr (ADR 0003) and 250 coins | no reroll; receipt accessible after reconnect |
| 06 | /home | Next fixture/prepare/live, training, outbid | no league -> discover; no fixture -> tutorial |
| 07 | /activity | Notifications, type, timestamp, deep link/read | stale item -> history, read state persisted |
| 08 | /market | Universal listings, filter role/age/rating/price | pagination, fresh timestamp, filters retained |
| 09 | /market/[auctionId] | Player attributes, reserve/price/countdown, bid | own max private; sold/read-only; no stale bids |
| 10 | /market/[auctionId]/bid | Enter maximum, preview binding escrow and slot | funds/slot rejection; retry same key on timeout; receipt |
| 11 | /market/my-bids | Leading/outbid/history, reserved funds | prior max private, release shown following outbid |
| 12 | /squad/[playerId]/sell | Reserve, fee/net preview, sell/release distinct | starter/academy/role restrictions; no irreversible mistake |
| 13 | /market/my-listings | Open/pending/sold/expired/canceled | cancel only prior first bid; lock reason/time |
| 14 | /market/transfers | Exact price/fee/net receipt, player history | cancellation/release and archived profiles |
| 15 | /squad | Current role-grouped roster 16–22, available slots | invalid roster and academy guidance, safe fallback |
| 16 | /players/[id] | Skills, role, age/potential/training/history | read-only if sold/retired; private training data scoped |
| 17 | /players/[id]/train | skill, XP, cap and next session | no-op vs success; week/age/potential; no paid boost |
| 18 | /squad/lineup | XI11 + five bench, save | duplicate/keeper/five-bowler constraints; 409 stale |
| 19 | /squad/order | Order XI by drag or up/down accessible buttons | reject invalid or duplicate set; keep unsaved edits |
| 20 | /squad/plan | batting/bowling modes and Impact auto/manual | server-save time/version, fallback behavior |
| 21 | /leagues | recruiting/active/completed, nearest fixture | empty CTA; three-room cap obvious |
| 22 | /leagues/discover | Public rooms, capacity/cadence/timezone | private hidden in API; full and eligibility errors |
| 23 | /leagues/create | name, capacity 4/6/8/10, cadence, playoff, visibility | schedule preview, free entry, request retry |
| 24 | /seasons/[id]/invite | invite/share/member list, leave/rotate | expiry, commissioner transfer, incomplete room timeout |
| 25 | /seasons/[id] | stand/fixture/rules, member status | recruiting vs active vs completed, immutable rules |
| 26 | /calendar | fixtures/timezone/reschedules/reminder toggle | overlap reason, UTC correctly localized |
| 27 | /seasons/[id]/table | P/W/L/T/NC/NRR/Pts and legend | exact ranking, 3dp NRR display |
| 28 | /seasons/[id]/bracket | top2/top4 bracket, upcoming matches | waiting/no playoff/replay/abandoned explicit |
| 29 | /fixtures/[id]/lobby | pitch, eligible XI, lock deadline, link to s56 | auto fallback, show your own confirmed lineup; the opponent's XI, bench, order and plans are never shown |
| 30 | /matches/[id]/toss | toss winner chooses bat/bowl | only winner acts; 15s timer, auto default |
| 31 | /matches/[id] | sticky score, target/RRR, recent balls, tactics | no future events, auto vs live, reconnect gaps |
| 32 | /matches/[id]/bat | intent/next batter preference | correct role, actual accepted vs applied receipt |
| 33 | /matches/[id]/bowl | legal bowlers quota, intent | previous bowler or impossible capacity disabled |
| 34 | /matches/[id]/impact | eligible incoming/outgoing + legality check | once, active batter disallowed, changes explained |
| 35 | /matches/[id]/break | target and second innings plan | server 20s; cannot reset XI or Impact |
| 36 | /matches/[id]/scorecard | batting/bowling/extras, delivery history | score aggregates reconcile; overs notation; completed immutable |
| 37 | /fixtures/[id]/result | margin/result, tactical summary, reward, next | tie/no-contest/replay/eligibility reasons; no duplicate |
| 38 | /seasons/[id]/result | rank, champion, payout, next season opt-in | abandoned playoff state; no reset |
| 39 | /club/history | past seasons, titles, player careers | search/history pagination; no previous seasons message |
| 40 | /club | permanent name/crest, trophy & equipped cosmetic | own vs permitted context; original visuals |
| 41 | /wallet | coins vs credits, available/reserved and ledger entries | no conversion; actual receipts; pending shown |
| 42 | /shop | fixed cosmetic catalogue, preview/buy/equip | already owned, no coin advantage, insufficient balance |
| 43 | /wallet/buy | fixed verified store SKUs, checkout/history | disabled until Phase9; pending/cancel/refund/restore |
| 44 | /wallet/earn | match/league rewards, optional ad | daily rolling cap/server verify/ad unavailable; no pressure |
| 45 | /promotions | approved sponsor placement/disclosure | disabled by default; age/consent/report inappropriate |
| 46 | /promotions/[id]/claim | approved terms, independent voucher claim | disabled, expiry, out of stock, duplicates, no pay-to-enter |
| 47 | /settings | locale, accessibility, sound, notification, privacy | opt-out, secure export/delete and reauth |
| 48 | /support | help, report, abuse/appeal and status | report evidence scoped; no public shaming |
| 49 | /staff/economy-lab | synthetic sim, charts/guardrail | staff only, no live currency edits |
| 50 | /staff/operations | audit, queue, ledger, alerts, reasoned remedies | MFA/role check, immutable audit, no ordinary app link |
## Design QA
For each route capture screenshots at 360/390/430dp and large system text; verify thumb reach and touch targets, contrast >=4.5:1 normal text, non-color state indicators, screen reader navigation and dynamic announcement only where useful. Check airplane mode, slow mobile data, app process killed, expired session, long user names, device time skew, empty/paginated lists, invalid form, duplicate tap, and retry. Prioritize screens 08–10, 18–20, 24–27, 29–37, 41 for human walkthrough. Test at least five target managers without coaching; observe first club, join/create league, place first bid, submit live tactic, find outcome and return to next fixture. Record completion, mistakes and confusion; revise before launch. No screen declared complete via screenshot alone.

## Addendum 2026-12-30 (owner decisions, not in the original kit)
These rows are additions for decisions made after the kit (ADR 0003 rupee purse, ADR 0004 owner pricing and trades, Tempo doc 10 live controls and captaincy). Gameplay-affecting rows are proposals until engine v4 and tests exist.
| ID | Route / page | Main action and data | Acceptance / edge case |
|---|---|---|---|
| 54 | /squad/captain | Pick captain and vice-captain | different players in XI; locks at first ball; cannot be Impact-out; proposed for engine v4 |
| 55 | /matches/[id] queue variant | Set next over now, edit until it starts | server revalidates when applied; saved plan if missed |

## Verification addendum 2026-12-31
Browser-checked against a local API (Playwright): s09 empty state, s30 and s55 with a live fixture, squad row to s16, confirm steps on trades, buy now and cancel listing. Accessibility at 390 px, reduced motion and 200% font: no unnamed controls, no overflow. Still unverified: native Android, screen reader on a device, s49 (economy lab, not built).

## Verification addendum 2027-01-01
s50 `/staff/operations` browser-checked at 390 px against a local API: granted view (counts, worker heartbeat, jobs, flags, Refresh), denied view identical to the app's not-found page with a neutral tab title, `noindex` meta, no horizontal overflow. Not checked: real Supabase MFA (aal2) sign-in, staging.

## Addendum 2027-01-01: opposition analysis (founder list section 12)
Founder rule: an opponent's playing XI is never shared. The API and this screen never return or hint at their selected XI, bench, batting order, line-up presets, captain or keeper, batting, bowling or phase plans, toss choices or commands, and nothing is listed in line-up order or framed as a "likely XI".
| ID | Route / page | Main action and data | Acceptance / edge case |
|---|---|---|---|
| 56 | /opp?c=[clubId] (from lobby s29, Home next match, club history) | Overview (record, squad shape, role counts), key batters and bowlers, batting depth, bowling variety, powerplay 1–6 / middle 7–15 / death 16–20, batting vs pace and vs spin, recent results, head to head. No advice on how to play them (founder 2027-01-01) | built only from finished matches (last 10) and public profile fields; identical before and after the opponent changes line-up or plans; with no finished matches the header says so; unknown or private club 404; splits start with matches played after migration 0046 |

## Addendum 2027-01-01: competitive, not easy (founder decision)
Founder: "we want to make game competitive not easy". Screens describe facts (the squad, sale prices, pitch rules, a player's numbers); they never make the manager's choice for them. Removed from the API and screens: the recommended XI and its pitch variants, form-based pick and drop advice, "better player left out" weakness, suggested training skill, auction engine-strength signals and intel risks that judge a price (`above_range`, `buy_now_high`, `role_covered`), Home "Suggestions, optional", pitch text telling you whom to pick, and `recommended_variant`. Kept: bench cover, usual line-up column, recent-sale price range and comparables, role counts against the typical XI shape, replacement rating change, age and potential facts, thin market, squad full and purse.
| ID | Route / page | Change | Acceptance |
|---|---|---|---|
| 06 | /home | no suggestions section | desk response has no `recommendations` |
| 17 | /players/[id]/training | no "Suggested this week" card or chip | training state has no `recommendation`, `recommendation_note` or `potential` |
| 18 | /squad/lineup | "Squad analysis" link, no "Recommended XI" | — |
| — | /analysis (squad analysis) | size, balance, strength, weaknesses, bench cover; Edit line-up and Saved line-ups | no `recommended`, `form`, `note`; no variant query |
| — | market intel and price guide | facts only; label "Recent sales (median)" not "Fair value" | no `signals`; no price-judging risks |
| 29 | pitch report | engine facts only; button "Edit line-up" | no `recommended_variant`; no "in the XI" or "makes the most" text |

## Addendum 2027-01-02: Impact Player rule (founder: "regarding impact players you have taken it wrong")
The in-game rule is engine v3's, inspired by the IPL Impact Player rule but not identical to it. Screens now state the v3 rule exactly; the stale "Impact is not in this engine version" page is replaced.
| ID | Route / page | Change | Acceptance |
|---|---|---|---|
| 34 | /impact (s34) | rules page: 5 nominees fixed before the toss, once per match, end of an over only, not the two batters at the crease, XI keeps a keeper and 5 bowling options, only 11 bat, Impact Player has a full 4-over quota | no "not in this engine version" text |
| 31 | live match decision | one-line rule under "Impact substitution" | — |
| 20 | /squad/plan | Manual says no swap is made if you don't choose; Auto states when the engine may swap (batting: 4+ wickets or chase over 10 an over; bowling: from over 13) | matches `recommend_impact` in engine v3 |

Differences from the IPL rule (IPL 2023 to 2027 seasons, public reporting) that need engine v4 and founder approval, not screen changes:
1. IPL captains name the XI and 5 substitutes after the toss, knowing whether they bat or bowl first. v3 uses the line-up saved before the toss.
2. IPL has no keeper or bowler-count condition on the swap (someone else keeps). v3 rejects a swap that leaves no wicketkeeper or fewer than 5 bowling options.
3. IPL also allows the swap at the fall of a wicket or when a batter retires (mid-over; the Impact Player then can't bowl the rest of that over). v3 allows it at the end of an over only, matching the game's over-boundary decisions.
4. The reduced-overs cut-off doesn't apply: matches are never shortened. (The overseas limit now applies; see the next addendum.)

## Addendum 2027-01-02: overseas players (founder: "set the number of foreign and national players based on what country they choose")
Policy `overseas-v1`: each club picks a home country once (any ISO 3166-1 country, fantasy game, managers worldwide). A player whose nationality differs is overseas. At most 4 overseas in the starting XI and 8 in the squad (IPL numbers). Nationalities are permanent.
| ID | Route / page | Change | Acceptance |
|---|---|---|---|
| 03 | create club | searchable "Home country" list (required for new clubs); note on the 4 / 8 limits; confirm sheet names the country as permanent | 422 for an unknown code |
| 04 | home (club without a country) | "Choose your home country" card with a confirm step | hidden once chosen; a second, different choice is refused (409) |
| 20 | /squad/lineup | "OS" mark on overseas players; "Overseas: n of 4 in the XI, m of 8 in the squad"; a fifth overseas starter blocks saving with the server's wording | server returns 422 with the same text |
| 20 | /analysis | "Overseas players" section from `analysis.overseas` | absent for a club without a country |
| 25, 26 | market list, auction detail | player nationality, ", overseas" when it differs from your country | bid refused with OVERSEAS_LIMIT (409) when the squad has 8 |
| 34 | /impact | new rule: with 4 overseas in the starting XI the Impact Player must be from your country | live bench hides blocked nominees; engine guard does the same for auto swaps |


## Addendum 2027-01-02: tactical playbooks (founder spec "15. Tactical Playbooks (P0)")
Policy `playbook-v1`, behind flag `playbooks` (default off). A playbook is an ordered list of "when this happens, do that" rules that the server follows at each over boundary when the manager has not chosen. Conditions read only what has happened (no future balls). The manager's live choice for an over always wins. Limits: 10 playbooks per club, 12 rules each.
| ID | Route / page | Change | Acceptance |
|---|---|---|---|
| 20 | /squad/plan | "Playbooks" button | opens the list |
| 20b | /playbooks (new, Squad group, Squad tools) | list with default badge; Edit, Duplicate, Make default, Delete (inline confirm); notice when the flag is off ("saved, not used in matches yet") | 409 STALE_VERSION on a stale edit; limit 10 shown |
| 20b | /playbooks editor | name, use for (every match, one league, one opponent), rules in priority order with up and down, add rule from the situations the server lists | server validates (422 with the reason); opponent can't be your own club; one playbook per scope |
| 33 | /live | "Your playbook" card: name and the last actions | only your own playbook is ever shown |
| 37 | result | "Playbook actions": rule, situation, response, bowler or Impact swap per over | own actions only; 404 for clubs not in the match |
Which playbook runs: one for this opponent, else one for this league, else the default. It is copied into the match at kick-off; later edits don't change a started match.


## Addendum 2027-01-02: match intelligence and post-match analysis (founder spec "18. Match Intelligence and post-match analysis (P0)")
Policy `analysis-v1`. Read-only: every figure is worked out on request from the stored result and its recorded origin (the same replay the server used), so it never changes a result and needs no migration. Only the two clubs in the match can read it, and each club sees only its own instructions and its own players' review. Nothing about the seed, the origin or the other club's choices leaves the server. No advice anywhere (founder decision 2027-01-01): strengths and weaknesses are phase facts, and "next actions" are plain links.
| ID | Route / page | Main action and data | Acceptance / edge case |
|---|---|---|---|
| mx | /mx?f=&s= (new, Match group) | Result card; tabs Summary (decisive performances, player of the match with its scoring rule, turning points, phase comparison), Scorecard (batting with SR and dismissal, bowling with economy, dots, wides, no balls, extras, fall of wickets with chase context, partnerships, phases), Charts (scoring progression, runs per over, run rate with required rate), Your side (instructions by over and by approach, playbook count, impact substitution, your players against their record before the match, links to Squad, Match plan, Training, Scouting) | 404 for clubs not in the match; 409 while not finished; a match recorded before ball-by-ball origins were kept shows "totals" (player figures and phase totals only) with a note; figures reconcile with the stored totals; charts have text summaries; offline read-only from cache |
| mh | /mh (new, Match group) | Match history: every finished match of your club, newest first, W/L/T/NR, your score first, league and round | "Older matches" by cursor; empty state; a match with no analysis opens the result (37) |
| 37 | result | "Match analysis" button | hidden for a no contest |
| 36 | scorecard | "Match analysis" button | hidden for a no contest |
| 39 | club history | "Match history" button | own club only |
| leagues | /leagues hub | "Match history" button | shown when you are in a league |
