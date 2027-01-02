# ADR 0003 — Virtual rupee purse replaces "credits"

Status: accepted by founder (chat, 2026-12-30). Supersedes the currency naming and the flat +5 increment in ADR 0001 and PRODUCTION_CONTRACT.

## Decision
- The auction currency is a **virtual rupee purse**, shown as ₹ lakh / ₹ crore (100 lakh = 1 crore). Players cost anywhere from lakhs to crores.
- It is play money: earned in game, never purchasable, no cash value, never withdrawable, never convertible to or from coins or real money. Real-money bidding is explicitly out of scope (CLAUDE.md; likely unlawful in India; Play Store restrictions). A legal opinion is needed before public launch.
- Ledger stores **integer lakh**. Ledger currency code `credits` is renamed `purse`; `coins` unchanged and isolated.

## Number mapping (old credit values x10, so balance is unchanged)
| Rule | Old (credits) | New (lakh) | Shown as |
|---|---|---|---|
| Welcome | 400 | 4,000 | ₹40 Cr |
| Periodic grant (28-day epoch) | 75 | 750 | ₹7.5 Cr |
| Grant cap on total incl. escrow | 700 | 7,000 | ₹70 Cr |
| System lot reserve | 40 | 400 | ₹4 Cr |
| Peer listing reserve range | 10–1000 | 10–10,000 | ₹10 L – ₹100 Cr |
| Auction fee | 5%, burned | 5%, burned, whole lakh, min 1 L | unchanged |
| Bid step | +5 flat | tiered: price < ₹1 Cr: 5 L; < ₹5 Cr: 10 L; >= ₹5 Cr: 25 L | |
| Anti-snipe | 30 s, cap +120 s | unchanged | |

The x10 scaling preserves every ratio in V3 economy balance; only the peer minimum reserve and the bid step are new design (finer steps so lakh-priced players are tradable). Engine v3 is unaffected (no currency in it).

## Consequences
- Update Phase 3 auction tests: tiered increment, lakh rounding of fee, boundary at ₹1 Cr and ₹5 Cr.
- Reward/economy simulation must be re-run with the new minimum reserve before the economy gate.
- UI: `apps/mobile/src/lib/money.ts` holds formatting, `minIncrementLakh` and `feeLakh`. Always label play money on Market, Bid, Club and Wallet.
- Kit documents in `docs/` and `reference/` still say "credits"; read them as purse (lakh) using the table above. Reference is frozen and not edited.
