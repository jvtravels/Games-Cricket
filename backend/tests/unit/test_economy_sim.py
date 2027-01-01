"""Fast checks for the offline economy simulation (dev/economy_sim.py): conservation and determinism.

Synthetic tooling only: no database, no network."""
from dataclasses import replace
from typing import Any

import pytest

from dev.economy_sim import Scenario, Sim, scenarios, tune_runs

TINY = Scenario("tiny", "test", clubs=40, years=1, seeds=(5,))


def _fingerprint(r: dict[str, Any]) -> tuple[Any, ...]:
    return (r["net"], r["total_purse"], r["players_total"], r["coin_burn"], r["liquid_active"],
            tuple(sorted(r["counts"].items())))


def test_deterministic_for_fixed_seed() -> None:
    assert _fingerprint(Sim(TINY, 5).run()) == _fingerprint(Sim(TINY, 5).run())
    assert _fingerprint(Sim(TINY, 5).run()) != _fingerprint(Sim(TINY, 6).run())


@pytest.mark.parametrize("sc", [
    TINY,
    replace(TINY, name="wave", wave_start_week=5, wave_weeks=2, wave_share=0.8),
    replace(TINY, name="ring", rings=2),
    replace(TINY, name="churn", churn=0.08, release=0.15),
])
def test_conservation_invariants(sc: Scenario) -> None:
    sim = Sim(sc, 9)
    r = sim.run()  # run() asserts purse/coin/player conservation and roster bounds every cycle
    ex = [i for i in range(sc.clubs) if sim.exists[i]]
    assert min(sim.purse[i] for i in ex) >= 0
    assert sum(sim.purse[i] for i in ex) == r["minted_welcome"] + r["minted_rewards"] \
        + r["minted_grant"] - r["burn_fee_peer"] - r["burn_fee_trade"] - r["burn_system"]
    owned = [p for i in ex for p in sim.roster[i]]
    assert len(owned) == len(set(owned))
    retired = sum(o == -2 for o in sim.p_owner)
    assert len(owned) + len(sim.pool) + retired == len(sim.p_role)
    assert r["players_owned"] == len(owned)
    assert r["club_years"] > 0


def test_scenario_list_covers_gate_cases() -> None:
    names = {s.name for s in scenarios(quick=True)}
    assert {"normal", "high_churn", "low_spend", "no_spend", "low_release",
            "stress_onboarding_wave", "stress_collusion"} <= names


def test_receive_cap_limits_ring_funnel() -> None:
    ring = replace(TINY, name="ring", rings=2, years=2)
    open_ = Sim(ring, 3).run()["ring_funnel"]
    capped = Sim(replace(ring, recv_topup_cap=300), 3).run()["ring_funnel"]
    assert open_ > 0
    assert capped < open_


# ---- launch policies (implemented, flags off): real caps, conservation, host clubs ----------------------
def test_shop_copy_matches_the_migration_catalogue() -> None:
    import re
    from pathlib import Path

    from dev.economy_sim import SHOP_CATALOG
    sql = (Path(__file__).resolve().parents[2] / "alembic/versions/0022_shop.py").read_text()
    prices = [int(p) for p in re.findall(r"\('[a-z-]+','[a-z]+','[^']+',(\d+),\d+\)", sql)]
    assert tuple(prices) == SHOP_CATALOG


BUNDLE = replace(TINY, name="bundle", platform_clubs=10, hosted_share=0.5, grant_per_cycle=100, grant_claim=0.8,
                 daily_v1=True, shop_v1=True, ads_purse=True, ads_coins=True, scout_v2=True, recv_topup_cap=600)


@pytest.mark.parametrize("sc", [BUNDLE, replace(BUNDLE, name="bundle_ring", rings=2, years=2),
                                replace(BUNDLE, name="max", ads_all_max=True)])
def test_launch_policies_conserve_money(sc: Scenario) -> None:
    sim = Sim(sc, 4)
    r = sim.run()  # asserts conservation every cycle, host purse included
    ex = [i for i in range(sc.clubs) if sim.exists[i]]
    minted = r["minted_welcome"] + r["minted_rewards"] + r["minted_grant"] + r["minted_ads"]
    burned = r["burn_fee_peer"] + r["burn_fee_trade"] + r["burn_system"] + r["burn_scout"]
    assert sum(sim.purse[i] for i in ex) + r["host_purse"] == minted - burned
    assert r["minted_ads"] > 0 and r["burn_scout"] > 0 and r["coin_daily"] > 0 and r["coin_ads"] > 0


def test_ad_purse_never_exceeds_the_policy_cap() -> None:
    from dev.economy_sim import ADS, CYCLE_WEEKS, WEEKS_PER_YEAR
    sc = replace(TINY, name="max", ads_purse=True, ads_all_max=True)
    r = Sim(sc, 2).run()
    cycles = WEEKS_PER_YEAR // CYCLE_WEEKS + 1
    assert r["counts"]["ad_views_purse"] <= sc.clubs * cycles * ADS.purse.per_cycle
    assert r["minted_ads"] == r["counts"]["ad_views_purse"] * ADS.purse.amount
    assert r["minted_ads"] > sc.clubs * (cycles - 2) * ADS.purse.per_cycle * ADS.purse.amount * 0.9


def test_host_clubs_hold_welcome_money_and_hosted_seasons_pay_nothing() -> None:
    plain = Sim(TINY, 7).run()
    hosted = Sim(replace(TINY, name="hosted", platform_clubs=25, hosted_share=1.0), 7).run()
    assert hosted["host_purse"] == 25 * plain["purse_per_club_start"]
    assert hosted["minted_rewards"] == 0 and plain["minted_rewards"] > 0
    assert hosted["counts"]["hosted_unpaid"] > 0


def test_launch_flags_off_leave_the_baseline_unchanged() -> None:
    off = replace(TINY, name="off", scout_take=0.9, grant_claim=1.0, ads_purse_per_cycle=3)
    assert _fingerprint(Sim(off, 5).run()) == _fingerprint(Sim(TINY, 5).run())


def test_scout_copy_matches_the_scouting_policy() -> None:
    svc = pytest.importorskip("app.domains.scouting.service")
    from dev.economy_sim import SCOUT as copy
    assert (copy.version, copy.fee_coins, copy.sign_price_lakh, copy.prospects) == (
        svc.POLICY.version, svc.POLICY.fee_coins, svc.POLICY.sign_price_lakh, svc.POLICY.prospects)


def test_grant_policy_is_the_tuned_value() -> None:
    """grant-v2 (2027-01-01): the smallest amount in the no-ads sweep that passes every gate at worst seed,
    including early launch and collusion rings with the receive cap (docs/economy-sim-report.md "Grant tuning")."""
    from app.domains.wallet.grants import POLICIES, POLICY
    assert (POLICY.version, POLICY.amount_lakh, POLICY.cycle_days) == ("grant-v2", 250, 28)
    assert POLICIES["grant-v1"].amount_lakh == 100  # history: rows claimed under v1 keep their meaning
    names = {s.name for s in tune_runs(quick=True)}
    assert {"tune_250_small", "tune_250_hosts", "tune_250_normal", "tune_250_collusion"} <= names
    assert all(s.grant_claim == 0.8 and not s.ads_purse and not s.scout_v2 and not s.daily_v1 for s in tune_runs(True))
