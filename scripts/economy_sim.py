"""First-pass purse economy model (ADR 0006). A deterministic spreadsheet-in-code, NOT a market simulation.

It answers one question: do the proposed faucets outrun the sinks? Every number is an ASSUMPTION taken from
ADR 0006 or marked below; none is measured. Output is for the founder's decision, never a certification.
All amounts are lakh (L) per club per 28-day cycle. Run: python scripts/economy_sim.py"""
from dataclasses import dataclass


@dataclass
class Assumptions:
    clubs: int = 1000
    start_purse: int = 4000            # welcome purse 40 Cr (ADR 0003)
    grant: int = 750                   # 28-day grant 7.5 Cr
    matches_per_cycle: float = 28.0    # ASSUMPTION: about one league match per day
    stipend_avg: float = 20.0          # ADR 0006: win 30 / tie 20 / loss 10
    season_payout_avg: float = 100.0   # ASSUMPTION: 1 Cr per club per season, one season per cycle
    release_per_cycle: float = 6.0     # ADR 0006 cap is 12; assume half used
    release_floor: float = 10.0
    trades_per_cycle: float = 3.0      # ASSUMPTION: peer sales per club per cycle
    avg_price: float = 250.0           # placeholder typical price
    fee: float = 0.05                  # market fee burn
    training_burn: float = 100.0       # ASSUMPTION: training cost per club per cycle
    upkeep_rate: float = 0.0           # PROPOSAL: squad upkeep, share of purse above the welcome purse drained per cycle
    upkeep_flat: float = 0.0           # PROPOSAL: flat squad upkeep per cycle


def cycle(a: Assumptions, purse_per_club: float) -> tuple[float, float, float]:
    faucet = a.grant + a.matches_per_cycle * a.stipend_avg + a.season_payout_avg + a.release_per_cycle * a.release_floor
    # peer sales only move purse between clubs; the fee is the sink. Prices scale with money in circulation.
    price = a.avg_price * (purse_per_club / a.start_purse)
    sink = a.trades_per_cycle * price * a.fee + a.training_burn + a.upkeep_flat + a.upkeep_rate * max(0.0, purse_per_club - a.start_purse)
    return faucet, sink, price


def run(a: Assumptions, cycles: int = 13) -> None:
    purse = float(a.start_purse)
    print(f"{'cycle':>5} {'faucet':>8} {'sink':>8} {'net':>8} {'purse/club':>11} {'typical price':>14}")
    for i in range(1, cycles + 1):
        f, s, price = cycle(a, purse)
        purse += f - s
        print(f"{i:>5} {f:>8.0f} {s:>8.0f} {f - s:>8.0f} {purse:>11.0f} {price:>14.0f}")
    growth = purse / a.start_purse
    print(f"\nAfter {cycles} cycles (about a year) average purse is {growth:.1f}x the starting purse.")
    print(f"Sinks absorb {100 * s / f:.0f}% of faucets in the last cycle.")
    need = a.trades_per_cycle * a.avg_price
    print(f"To balance with the market fee alone a club would need to sell roughly "
          f"{(f - a.training_burn) / (a.fee * a.avg_price):.0f} players per cycle at {a.avg_price:.0f} L (assumed: {a.trades_per_cycle:.0f}).")
    print(f"(for scale: assumed sales volume per club per cycle is {need:.0f} L)")


if __name__ == "__main__":
    print("== As written in ADR 0006 =="); run(Assumptions())
    print("\n== Proposal: half stipend, 300 L flat upkeep, 20% drain above welcome purse ==")
    run(Assumptions(stipend_avg=10.0, upkeep_flat=300.0, upkeep_rate=0.20))
