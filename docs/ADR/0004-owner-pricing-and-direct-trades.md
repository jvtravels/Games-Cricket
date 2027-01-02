# ADR 0004 — Owner-set auction prices and direct trades

Status: accepted by founder (chat, 2026-12-30). Defaults below are proposals to be tuned by simulation and abuse review. Extends ADR 0003.

## Owner-set prices
- The owner chooses the **starting price (reserve)**, from ₹10 L to ₹100 Cr, and the **duration** (2 h, 12 h or 24 h; was fixed at 2 h).
- Optional **Buy Now** price, above the reserve. It is only available until the first bid, then it disappears. Buying ends the auction at once through the same escrow and settlement path.
- Reserve and Buy Now cannot change once a bid exists. No cancel once a bid exists (unchanged).
- UI shows recent similar sales as a guide only. It never sets or limits the price.
- Fee: 5% of the final price, whole lakh, min 1 L, removed from the game.

## Direct trades
- A **private offer to one named club**: player(s) for player(s), 1-for-1 up to 2-for-2, plus an optional **purse top-up paid by the proposer**. A pure purse-for-player direct sale is also allowed.
- The recipient can **accept, decline or counter**. Offers expire after 24 h. Both players are locked, and the top-up (plus fee) is escrowed, until the offer is answered.
- Settlement is **atomic and idempotent**: both players and the purse move together or not at all. The server revalidates both squads (16-22 players, 1 keeper, at least 5 bowlers), live-match locks, the 28-day starter lock and escrow at accept time.
- Fee: 5% of the **purse part only** (whole lakh, min 1 L), burned, paid by the proposer. Pure player swaps cost nothing.

## Abuse guardrails (proposed defaults, configurable)
Direct trades are the easiest way to move purse between accounts or to feed one club from another, so:
- One verified account = one club. Trades need both clubs to be past onboarding and the starter lock.
- **Weekly purse flow cap per club pair** (default ₹15 Cr), and a per-club cap on direct trades per day (default 5). Over the cap the offer is refused with a clear message.
- Repeated or lopsided pair activity is flagged for staff review, not auto-banned (as before).
- No trade is possible while either club has a player in a live match.
- Every trade writes an immutable receipt and balanced ledger postings. Both managers see it in transfer history.
- Prices that sit far from recent sales do not block a trade, but feed the review flag.

## Consequences
- Phase 3 gets new tables and tests: offer, offer_item, trade receipt; contention tests (offer accepted while a player is bid on, listed, or in a match); atomic rollback tests; cap tests.
- A player in an open direct offer cannot be listed for auction, and a listed player cannot be offered. The two paths share one lock.
- The economy simulation must model owner-chosen reserves and direct trades (including a colluding pair) before the economy gate.
- Screens: sell (09/12) and a new trade-offer, inbox and counter flow (extend 14 transfers). Canvas storyboards: "Sell player" and "Direct trade offer".
