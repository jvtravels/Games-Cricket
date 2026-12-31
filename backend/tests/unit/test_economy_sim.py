"""Fast checks for the offline economy simulation (dev/economy_sim.py): conservation and determinism.

Synthetic tooling only: no database, no network."""
from dataclasses import replace
from typing import Any

import pytest

from dev.economy_sim import Scenario, Sim, scenarios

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
