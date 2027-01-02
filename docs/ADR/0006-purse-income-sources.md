# ADR 0006 — More ways to earn purse (proposed)

Status: proposed by builder on founder's delegated authority (2026-12-30). Amounts are placeholders. Nothing ships until the economy simulation passes; every source sits behind a staff flag.

## Problem
Purse came only from the welcome purse, the 28-day grant and peer sales. A manager who bids badly could be stuck with no way to recover.

## New sources (all server-paid, ledgered, integer lakh)
| Source | Proposed amount | Cap |
|---|---|---|
| Matchday stipend | win 30 L, tie 20 L, loss 10 L | first 2 matches per rolling 24 h |
| Season payout | champion 5 Cr, any finisher 1 Cr, ranks between by table | once per season |
| Release to pool | floor 10 L, instant | 3 per 7 days; not for starter-locked players |
| Milestones | first win 50 L, first sale 50 L, 10 trained players 1 Cr | one time each |
| Recovery grant | tops up to the cost of a legal squad | one time per 28 days; needs a legal-squad shortfall |

Existing: welcome 40 Cr, grant 7.5 Cr per 28 days (cap 70 Cr including escrow), peer sales net of the burned 5% fee.

## Rules
- Purse never purchasable, never convertible with coins or money (ADR 0003, ADR 0005).
- Grants never depend on spending. House clubs and colluding pairs earn nothing extra: trade caps from ADR 0004 apply.
- Release-to-pool is a faucet; the floor must stay below typical market value to avoid farming. Rate-limited.
- Sinks stay: 5% fee burn, trade top-up fee, training costs.

## Gate
Re-run the economy simulation with these sources (inflation per season, farming by a pair, 90-day purse distribution) before any flag is on. Founder approves the final numbers.

## Rollback
Flag each source off; ledger history stays intact.

## First simulation result (2026-12-31)
`scripts/economy_sim.py` (faucet/sink model, assumptions listed in the file): with these sources as proposed, average purse grows about 5x in a year and prices follow. The 5% fee absorbs about 19% of faucets. The gate is **not passed**. Options: cut the matchday stipend, add sinks (squad upkeep, training costs), cap purse, or scale payouts down. No source may go live until a re-run balances.

## Proposed rebalance (2026-12-31, not approved)
Re-run of `scripts/economy_sim.py` with the matchday stipend halved (avg 10 L), a flat squad upkeep of 300 L per cycle and a 20% per-cycle drain on purse above the welcome purse: average purse reaches about 1.9x in a year and the curve flattens (sinks absorb about 96% of faucets). Lighter variants (10% drain, 200 L upkeep) still reach 2.5x. Trade-off: the drain penalises hoarding, so it must be shown plainly in the UI. These numbers are assumptions from a deterministic model, not measured play. Needs founder approval before any source ships.

## Decision (2026-12-31, founder-delegated, ADR 0001)
The rebalance above is adopted as the working design: half stipend, 300 L flat upkeep, 20% drain above the welcome purse, shown plainly in the UI. Still gated: no source goes live until it is built behind a default-off flag with ledger entries and the simulation is re-run against measured play from staging.
