# ADR 0005 — Cosmetics-only monetization; two balances, one Wallet

Status: proposed by builder on founder's delegated authority (chat, 2026-12-30). All real-money flags stay OFF until Phase 9 and independent review.

## Decision
1. **Two balances stay separate** (ADR 0003): purse (play money, competitive) and coins (cosmetics only). They are shown together in one Wallet, with Earn and Shop reachable from it. They never convert, in either direction.
2. **Revenue comes only from cosmetics**, bought with coins: crests, kits, stadium and scoreboard themes, celebration effects, profile frames. No gameplay effect, ever.
3. **Allowed, in order of safety**
   1. Cosmetic shop (coins), earned prestige items excluded from sale.
   2. Starter bundle (one-time) and fixed coin packs. Prices set by the founder. Flag `purchases_enabled` = false.
   3. Optional season cosmetic pass. Flag off.
   4. Rewarded video for coins only. Flag `ads_enabled` = false. Never during a live decision. Capped 3 per rolling 24 h.
   5. Labelled sponsorship. Flag off, 18+, never gates play.
4. **Forbidden**: paid purse, players, training, league entry or rerolls; random-reward boxes; countdown or scarcity pressure aimed at minors; purchase-based reward eligibility; cash-out of any kind.
5. **Motivation levers (no pay-to-win)**: earned-only trophies and badges (not sold), cosmetic sets and collections, gifting a cosmetic to a league mate, kit and crest shown on result cards and tables, a cheap first purchase (starter bundle).
6. **Season purse payout** (small, capped, by rank) is a proposal only. It is added after the economy simulation passes and sits behind a staff flag.

## Consequences
- Wallet, Earn, Shop and Coin packs are one connected surface. Coin-pack screen explains purchases are off until reviewed.
- Server grants coins and verifies receipts; the client never grants anything. Ledger entry for every coin movement.
- A legal opinion (India online-gaming law, DPDP, Play policy on minors) is required before any flag is turned on.

## Rollback
Flags off removes all paid surfaces; the free game is unaffected.
