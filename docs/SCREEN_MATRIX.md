# 50-screen build matrix
This is a production contract, not an image mockup. Retain all V3 screen requirements; use original Boundary visual identity (provisional brand). Portrait-first 360–430dp, 5 tabs Home/Market/Squad/Leagues/Club, contextual match center and wallet. Shared design tokens: dark navy background, high-contrast surfaces, restrained green action and amber live markers; no color-only status, user may choose reduced motion and system large text. Use tabular score figures, accessible text labels, minimum 48dp Android target, clear focus, avoid nested scroll and heavy animations, keyboard-safe forms. Keep map of route IDs even for modal/feature-disabled screens, not 50 redundant pages. No decorative numbers or fake metrics. Every data route must have skeleton, empty, stale cached read-only, recoverable error, pending action, success, unavailable/permission and refresh behavior. Distinct balance icons/labels and primary CTA; updates must not discard pending inputs or move controls unexpectedly. Server-side errors actionable. For list rows use stable keys, virtualized list and cursor, never render entire global market. Store deadlines display locally but server owns cutoffs. No paid CTA overlay on live tasks. IDs correspond to V3 screen spec and audit.
| ID | Route / page | Main action and data | Acceptance / edge case |
|---|---|---|---|
| 01 | /welcome | Explain management-only; sign in or tutorial | one CTA, guest only isolated tutorial |
| 02 | /sign-in | Google OAuth/consent/recovery | expired redirect, network, account already exists, session refresh |
| 03 | /setup/club | Name/city/crest/create | normalized moderated input; retry same creation key |
| 04 | /setup/squad | 18 players, roles, welcome 400 and 250 | no reroll; receipt accessible after reconnect |
| 05 | /tutorial | Guide one batting and one bowling choice | skip/resume; no real rewards/competitive advantage |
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
| 29 | /fixtures/[id]/lobby | pitch, eligible XI, lock deadline | auto fallback, show confirmed lineup |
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
