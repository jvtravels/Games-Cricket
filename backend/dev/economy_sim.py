"""Offline Monte Carlo economy simulation for BOUNDARY (local tooling, SYNTHETIC results only).

Never imported by app code; never touches a database or the network. It models the policies that
are actually implemented in backend/app (purse in lakh, 5% half-even fee, tiered bid step, system lot
feeder, direct trades with top-up, weekly pair flow cap, season rewards, release to pool, starter lock)
by importing the real constants and pure functions. Everything else (behaviour of managers, activity,
valuation, coin earning) is an ASSUMPTION listed in `ASSUMPTIONS` and printed with every report.

The reference sim reference/cricket-manager/role_economy.py (frozen) is read for behavioural
assumptions only (valuation formula, bidder sampling, churn, release, coin earn/spend), scaled x10
from credits to lakh per ADR 0003.

Run: cd backend && .venv/bin/python -m dev.economy_sim --out /path/report.txt [--quick]
"""
# ruff: noqa: ISC004, C408, RUF007
from __future__ import annotations

import argparse
import json
import random
import statistics
import sys
from collections import deque
from dataclasses import dataclass, field
from typing import Any

from app.config import settings
from app.core.money import fee_lakh, min_increment
from app.domains.ads.rewards import POLICY as ADS
from app.domains.clubs.service import WELCOME_COINS, WELCOME_PURSE
from app.domains.leagues.season_run import REWARD_CAP_30D, REWARDS
from app.domains.market import feeder
from app.domains.market.auctions import PAIR_WEEKLY_CAP_LAKH
from app.domains.market.trades import DAILY_OFFER_CAP, MAX_PER_SIDE, MAX_TOPUP_LAKH
from app.domains.players.starter import MAX_ROSTER, MIN_ROSTER, STARTER_LOCK_DAYS
from app.domains.wallet.daily import POLICY as DAILY
from app.domains.wallet.grants import POLICY as GRANT
from app.engine.v3 import engine as v3


# ---- Real policy constants (imported above), plus two copied numbers --------------------------
# Scouting's policy is copied (not imported) so this tool does not depend on the scouting module being
# present; tests/unit/test_economy_sim.py checks the copy against app/domains/scouting when it exists.
@dataclass(frozen=True)
class ScoutCopy:
    version: str = "scout-v3"  # v3 only moved the week boundary to Monday 00:00 UTC; fees and limits are unchanged
    fee_coins: int = 20          # per weekly trip (burned)
    sign_price_lakh: int = 100   # signing one of the trip's prospects (burned)
    prospects: int = 3


SCOUT = ScoutCopy()
# Peer listing reserve range 10..10000 lakh: backend/app/domains/market/auctions.py:68 (inline literal).
PEER_RESERVE_MIN, PEER_RESERVE_MAX = 10, 10000
# Reference gate: "balances >=100 credits"; ADR 0003 multiplies old credits by 10 -> 1000 lakh.
LIQUID_THRESHOLD_LAKH = 1000

WEEKS_PER_YEAR = 52
CYCLE_WEEKS = 4  # 28-day market/coin cycle
STARTER_LOCK_WEEKS = STARTER_LOCK_DAYS // 7
FREE_SLOT_QUOTA_PCT = min(feeder.QUOTA_PCT, feeder.QUOTA_CAP_PCT)
SYSTEM_LOTS_PER_WEEK_CAP = feeder.MAX_OPEN * 7  # 24h lots, at most MAX_OPEN open at once
ROLE_LIST = tuple(dict.fromkeys(v3.ROLES))
BOWLER_ROLES = ("All-rounder", "Fast bowler", "Spinner")
# Cosmetic catalogue: base prices from reference role_economy.py (200..800) and the contract's two
# fixed new items per 84-day quarter (docs/PRODUCTION_CONTRACT.md "Coins": 350 jersey, 650 theme).
COIN_BASE_CATALOG = (200, 250, 400, 500, 800)
COIN_QUARTER_ITEMS = (350, 650)
# Real shop catalogue (flag shop): prices copied from the seed rows in alembic/versions/0022_shop.py
# (the catalogue lives only in that migration). tests/unit/test_economy_sim.py checks this copy.
SHOP_CATALOG = (60, 60, 80, 80, 100, 100, 120, 120)
# Engagement mix for the implemented daily reward and rewarded video (ASSUMPTION, no measured play):
# (share of clubs, chance of opening the app on a given day, videos watched per open day per currency).
ENGAGEMENT = ((0.50, 0.25, 0), (0.30, 0.60, 1), (0.20, 0.95, 3))
# Starters per club: the real V3 squad (used for host clubs' free roster slots).
STARTERS = len(v3.ROLES)

ASSUMPTIONS = [
    "SYNTHETIC: no measured play exists. Nothing here is a forecast; it checks policy arithmetic only.",
    "Time step is one week; a 'cycle' is 4 weeks (28 days). Auction durations (2/12/24 h) are collapsed "
    "into the week; concurrent-bid escrow overlap and live-match locks are not modelled.",
    "Valuation copied from reference role_economy.py x10: willing to pay 10*(30+5*gain+0.45*rating) "
    "lakh * U(0.75,1.25), where gain = rating - weakest same-role player (58 if none); bid only if "
    "gain>=3, roster<22 and purse covers the bid. Ratings are static (no aging, training, retirement).",
    "Each auction samples 12 random active clubs as potential bidders (reference). Price follows the "
    "real rule: min(leader max, max(reserve, second max + real min_increment)).",
    "Peer listings: each active club lists one random unlocked player with probability 0.12/week "
    "(reference: clubs/2 sales per 28 days). Reserve = 10*(30+0.45*rating)*U(0.5,1.0) lakh, clamped "
    "to the real 10..10000 range.",
    "Direct trades: 0.03/week per active club proposes a 1-for-1 swap with a random active club; "
    "top-up = proposer valuation of the target minus baseline value of the offered player, clamped "
    "to the real 0..1500 cap; 60% accepted; real 5% fee on the top-up only; proposer needs top-up+fee.",
    "Legal squad is simplified to: 16..22 players, >=1 wicketkeeper, >=5 bowlers/all-rounders (the "
    "real check also needs a valid XI via the V3 engine). Starters are the real V3 18-player squad, "
    "locked 28 days (real lock); players bought later are tradable at once.",
    "Season rewards: every active club joins one season per 4 weeks with probability 0.85; size is "
    "uniform over 4/6/8/10 and rank is uniform (no skill correlation). Real REWARDS table and 3 paid "
    "seasons per rolling 30 days cap are applied. Matchday stipend, 28-day grant, milestones and "
    "recovery grant (ADR 0006/V3 grant) are NOT implemented in backend, so they are NOT modelled "
    "(only used as a labelled mitigation sensitivity).",
    "Release: a club with >=20 players releases its weakest legal-to-remove player with per-cycle "
    "probability (normal 0.55, low 0.15 as in reference), converted to a weekly rate. Release has no "
    "starter-lock check in the real code, so none is modelled. Released players join the system pool.",
    "System feeder: weekly quota = 45% of free slots over ALL clubs incl. dormant (real _quota); "
    "weekly issue capped by the real 40-open-at-once x 7 daily rotations = 280 lots/week; reserve 400; "
    "pool reused before minting; pool trimmed to 30 (trimmed players retire). Whole price burned.",
    "Activity: weekly churn probability = 1-(1-c)^(1/4) for per-cycle c (normal 1.5%, high 8%), "
    "reactivation 8% per cycle (reference). Dormant clubs keep purse and players, take no action.",
    "Coins: only the 250 welcome coins are minted by implemented backend code. Earn/spend below "
    "follows the reference and the client prototype (3-10 rewards of 15/20/30 per cycle plus 30% "
    "chance of 50/125/250); spend probability per cycle = scenario 'spend' on a random affordable "
    "unowned cosmetic. This is an ASSUMPTION about unbuilt features, not implemented policy.",
    "'low_spend' and 'no_spend' follow the reference: they change only the coin sink; the purse "
    "economy is identical to 'normal' by construction.",
    "Weekly pair flow is counted within the simulated week only (real: rolling 7 days).",
    "LAUNCH POLICIES (implemented, every flag still off): grant-v1 100 L per 28 days, claimed by an "
    "active club with probability 'grant_claim'; daily-v1 Coins 10,10,15,15,20,20,40 on consecutive open "
    "days (a missed day or a dormant week resets the streak); ads-v1 purse 25 L x max 3/day, 20 per 28 "
    "days, Coins 10 x max 5/day, 20 per 28 days (the 28-day window is approximated by the sim cycle); "
    "scout-v2 one trip per week for 20 Coins (burned), sent with probability 'scout_trip' by an active club "
    "with 20 Coins; after a trip the club signs one prospect with probability 'scout_take' if it has a free "
    "slot and 100 L, giving a rating 50..62 player (price burned); the ad-unlocked extra trip is not "
    "modelled because ads stay off; real 8-item shop 60..120 Coins, each item "
    "bought once; receive cap 600 L per 28 days from config.",
    "Engagement mix (ASSUMPTION): 50% of clubs open the app on 25% of days and watch no videos, 30% open "
    "on 60% of days and watch 1 video per currency per open day, 20% open on 95% of days and watch 3. "
    "'ads max' runs make every active club watch the daily maximum every day (upper bound).",
    "Host clubs (is_platform): created by seed_leagues with the real welcome purse and Coins, never bid, "
    "list, trade or claim; their free roster slots count in the feeder quota as in the real _quota; their "
    "18 starters are not modelled as players. A season with a host pays no reward to anyone (real "
    "'hosted_league'); 'hosted_share' is the assumed share of player seasons played with hosts.",
    "Collusion ring: 1 beneficiary + 4 donor clubs; after donors' starter lock ends they push "
    "min(remaining weekly cap, purse - fee) to the beneficiary as a swap-with-top-up each week and "
    "swap junk players back at zero top-up (no purse, no fee, no cap in real code).",
]


@dataclass(frozen=True)
class Scenario:
    name: str
    description: str
    clubs: int = 1000
    years: int = 5
    seeds: tuple[int, ...] = (11, 23, 37, 51, 73)
    churn: float = 0.015           # per 28-day cycle
    reactivate: float = 0.08       # per 28-day cycle
    coin_spend: float = 0.30
    release: float = 0.55          # per cycle, clubs with >=20 players
    list_p: float = 0.12
    trade_p: float = 0.03
    join_p: float = 0.85
    wave_start_week: int | None = None   # rapid onboarding: late clubs join in the wave window
    wave_weeks: int = 2
    wave_share: float = 0.0
    rings: int = 0
    ring_donors: int = 4
    # policy knobs (defaults = production; changed ONLY in mitigation sensitivity runs)
    pair_cap: int = PAIR_WEEKLY_CAP_LAKH
    swap_value_in_flow: bool = False   # sensitivity: count value gap of 0-top-up swaps toward pair flow
    fee_pct_topup: int = 5
    max_open: int = feeder.MAX_OPEN
    grant_per_cycle: int = 0           # sensitivity only: NOT implemented in backend
    grant_ceiling: int = 0             # 0 = none; contract V3 grant tops up only below 7000 L (700 credits x10)
    recv_topup_cap: int = 0            # sensitivity: max top-up purse a club may RECEIVE per 28 days (0 = off)
    # implemented policies whose flags are still OFF (launch pass 2027-01-01); defaults = flag off
    platform_clubs: int = 0            # host clubs: minted the welcome purse/Coins, never act
    hosted_share: float = 0.0          # share of player seasons played in a hosted league (no rewards)
    grant_claim: float = 1.0           # chance an active club claims the grant in a cycle
    daily_v1: bool = False
    shop_v1: bool = False              # real shop replaces the assumed coin earn and catalogue
    ads_purse: bool = False
    ads_coins: bool = False
    ads_all_max: bool = False          # upper bound: every active club watches the daily maximum
    ads_purse_amount: int = ADS.purse.amount
    ads_purse_per_cycle: int = ADS.purse.per_cycle
    scout_v2: bool = False
    scout_trip: float = 0.5   # ASSUMPTION: share of active clubs that send the weekly trip when they can pay
    scout_take: float = 0.25  # ASSUMPTION: share of trips that end in a signing when the club can pay
    sens: bool = False
    extra: dict[str, Any] = field(default_factory=dict)


def _fee(amount: int, pct: int) -> int:
    return fee_lakh(amount) if pct == 5 else max(1, (amount * pct + 50) // 100)


def _base_value(rating: int) -> int:
    return round(10 * (30 + 0.45 * rating))


class Sim:
    def __init__(self, sc: Scenario, seed: int) -> None:
        self.sc, self.rng, self.seed = sc, random.Random(seed), seed
        n = sc.clubs
        self.purse = [0] * n
        self.coins = [0] * n
        self.roster: list[list[int]] = [[] for _ in range(n)]
        self.exists = [False] * n
        self.active = [False] * n
        self.join_week = [0] * n
        self.inv: list[set[str]] = [set() for _ in range(n)]
        self.paid_days: list[deque[int]] = [deque() for _ in range(n)]
        self.minrole: list[dict[str, int] | None] = [None] * n
        # players
        self.p_role: list[str] = []
        self.p_rating: list[int] = []
        self.p_owner: list[int] = []        # club index, -1 pool, -2 retired
        self.p_lock: list[int] = []         # first week the player is tradable
        self.pool: list[int] = []
        self.week = 0
        # purse accounting
        self.mint_welcome = self.mint_reward = self.mint_grant = 0
        self.burn_fee_peer = self.burn_fee_trade = self.burn_system = 0
        self.coin_welcome = self.coin_earn = self.coin_burn = 0
        self.mint_ads = self.burn_scout = self.coin_daily = self.coin_ads = self.coin_scout = 0
        # launch features use their own RNG so runs without them stay identical to earlier reports
        self.xrng = random.Random(seed * 7919 + 1)
        self.eng = [0] * n
        self.streak = [0] * n
        self.seen_week = [-9] * n
        self.ads_cycle: list[list[int]] = [[0, 0] for _ in range(n)]
        self.host_purse = sc.platform_clubs * WELCOME_PURSE
        self.host_coins = sc.platform_clubs * WELCOME_COINS
        self.host_free = sc.platform_clubs * max(0, MAX_ROSTER - STARTERS)
        self.mint_welcome += self.host_purse
        self.coin_welcome += self.host_coins
        self.pair_week: dict[tuple[int, int], int] = {}
        self.recv_log: dict[int, deque[tuple[int, int]]] = {}
        self.ring_of: dict[int, int] = {}   # donor -> beneficiary
        self.beneficiaries: list[int] = []
        self.ring_clubs: set[int] = set()
        self.ring_funnel = 0
        self.ring_swap_value = 0
        self.sys_open_issued_week = 0
        # stats
        self.sales_week: list[tuple[str, int]] = []
        self.counts = dict(sys_sold=0, sys_unsold=0, peer_sold=0, peer_unsold=0, peer_pair_cap=0,
                           trades=0, trades_capped=0, releases=0, minted_players=0, trimmed=0,
                           rewards_unpaid_cap=0, seasons=0, hosted_unpaid=0, scouted=0, scout_trips=0, grants=0,
                           ad_views_purse=0, ad_views_coins=0, shop_buys=0)
        self.cycle_prices_all: list[list[int]] = []
        self.cycle_prices_sys: list[list[int]] = []
        self._cp_all: list[int] = []
        self._cp_sys: list[int] = []
        self.series: list[dict[str, float]] = []
        self.club_weeks = 0
        self._plan_joins()

    # ---- setup -----------------------------------------------------------------------------
    def _plan_joins(self) -> None:
        sc = self.sc
        order = list(range(sc.clubs))
        self.join_at = {i: 0 for i in order}
        if sc.wave_start_week is not None:
            late = order[int(sc.clubs * (1 - sc.wave_share)):]
            for k, i in enumerate(late):
                self.join_at[i] = sc.wave_start_week + (k * sc.wave_weeks) // max(1, len(late))
        # rings use the first clubs (indices are exchangeable)
        r = 0
        for _ in range(sc.rings):
            ben = r
            self.beneficiaries.append(ben)
            self.ring_clubs.add(ben)
            for d in range(1, sc.ring_donors + 1):
                self.ring_of[r + d] = ben
                self.ring_clubs.add(r + d)
            r += 1 + sc.ring_donors

    def _new_player(self, role: str, owner: int, lock: int, pid_seed: int) -> int:
        p = v3.make_player(f"s{pid_seed}", role, self.rng.getrandbits(62))
        self.p_role.append(role)
        self.p_rating.append(int(p["rating"]))
        self.p_owner.append(owner)
        self.p_lock.append(lock)
        self.counts["minted_players"] += 1
        return len(self.p_role) - 1

    def _create_club(self, i: int) -> None:
        self.exists[i] = self.active[i] = True
        self.join_week[i] = self.week
        self.purse[i] = WELCOME_PURSE
        self.coins[i] = WELCOME_COINS
        self.mint_welcome += WELCOME_PURSE
        self.coin_welcome += WELCOME_COINS
        for role in v3.ROLES:  # real V3 starter distribution: 18 players, fixed role mix
            pid = self._new_player(role, i, self.week + STARTER_LOCK_WEEKS, len(self.p_role))
            self.roster[i].append(pid)
        self.minrole[i] = None
        if self._engaged():
            u, acc = self.xrng.random(), 0.0
            for k, (share, *_rest) in enumerate(ENGAGEMENT):
                acc += share
                if u < acc:
                    self.eng[i] = k
                    break
            else:
                self.eng[i] = len(ENGAGEMENT) - 1

    def _engaged(self) -> bool:
        return self.sc.daily_v1 or self.sc.ads_purse or self.sc.ads_coins

    def _real_coins(self) -> bool:
        # scouting spends Coins, so with it on only the real Coin faucets count (no assumed earn)
        return self.sc.daily_v1 or self.sc.shop_v1 or self.sc.ads_coins or self.sc.scout_v2

    # ---- helpers ---------------------------------------------------------------------------
    def _min_role(self, i: int) -> dict[str, int]:
        m = self.minrole[i]
        if m is None:
            m = {}
            for pid in self.roster[i]:
                r = self.p_role[pid]
                v = self.p_rating[pid]
                if r not in m or v < m[r]:
                    m[r] = v
            self.minrole[i] = m
        return m

    def _legal(self, ids: list[int]) -> bool:
        if not MIN_ROSTER <= len(ids) <= MAX_ROSTER:
            return False
        roles = [self.p_role[p] for p in ids]
        return "Wicketkeeper" in roles and sum(r in BOWLER_ROLES for r in roles) >= 5

    def _legal_without(self, i: int, pid: int) -> bool:
        return self._legal([p for p in self.roster[i] if p != pid])

    def _bid(self, i: int, role: str, rating: int) -> int | None:
        if len(self.roster[i]) >= MAX_ROSTER:
            return None
        gain = rating - self._min_role(i).get(role, 58)
        if gain < 3:
            return None
        base = 10 * (30 + 5 * gain + 0.45 * rating)
        return min(self.purse[i], round(base * self.rng.uniform(0.75, 1.25)))

    def _transfer(self, pid: int, src: int, dst: int) -> None:
        if src >= 0:
            self.roster[src].remove(pid)
            self.minrole[src] = None
        if dst >= 0:
            self.roster[dst].append(pid)
            self.minrole[dst] = None
        self.p_owner[pid] = dst

    def _run_auction(self, pid: int, seller: int | None, reserve: int, bidders: list[int]
                     ) -> tuple[int, int] | None:
        role, rating = self.p_role[pid], self.p_rating[pid]
        offers = []
        for b in bidders:
            if b == seller or not self.active[b]:
                continue
            bid = self._bid(b, role, rating)
            if bid is not None and bid >= reserve:
                offers.append((bid, b))
        if not offers:
            return None
        offers.sort(reverse=True)
        top, buyer = offers[0]
        price = reserve if len(offers) == 1 else min(
            top, max(reserve, offers[1][0] + min_increment(offers[1][0])))
        return price, buyer

    # ---- weekly step -----------------------------------------------------------------------
    def step(self) -> None:
        sc, rng = self.sc, self.rng
        self.pair_week.clear()
        self.sales_week = []
        wk_churn = 1 - (1 - sc.churn) ** (1 / CYCLE_WEEKS)
        wk_react = 1 - (1 - sc.reactivate) ** (1 / CYCLE_WEEKS)
        wk_release = 1 - (1 - sc.release) ** (1 / CYCLE_WEEKS)
        for i in range(sc.clubs):
            if not self.exists[i]:
                if self.join_at[i] <= self.week:
                    self._create_club(i)
                continue
            if i in self.ring_clubs:
                continue  # ring clubs never go dormant (they are the attack)
            if self.active[i]:
                if rng.random() < wk_churn:
                    self.active[i] = False
            elif rng.random() < wk_react:
                self.active[i] = True
        ids = [i for i in range(sc.clubs) if self.exists[i] and self.active[i]]
        self.club_weeks += sum(self.exists)

        if self.week % CYCLE_WEEKS == 0 and self.week > 0:
            for i in ids:
                self._cycle_start(i)
        self._engaged_week(ids)
        if self.sc.scout_v2:
            self._scout_week(ids)
        self._season_rewards(ids)
        if self.ring_of:
            self._collude()
        self._releases(ids, wk_release)
        self._system_lots(ids)
        self._peer_listings(ids)
        self._trades(ids)
        if self.week % CYCLE_WEEKS == CYCLE_WEEKS - 1:
            self._close_cycle(ids)
        self.week += 1

    def _cycle_start(self, i: int) -> None:
        rng, sc = self.rng, self.sc
        if sc.grant_per_cycle and (sc.grant_claim >= 1 or i in self.ring_clubs or self.xrng.random() < sc.grant_claim):
            self.counts["grants"] += 1
            g = sc.grant_per_cycle
            if sc.grant_ceiling:
                g = min(g, max(0, sc.grant_ceiling - self.purse[i]))
            self.purse[i] += g
            self.mint_grant += g
        if self._real_coins():
            ok = [(f"s{k}", p) for k, p in enumerate(SHOP_CATALOG) if f"s{k}" not in self.inv[i] and self.coins[i] >= p]
            if sc.shop_v1 and ok and self.xrng.random() < sc.coin_spend:
                k, p = self.xrng.choice(ok)
                self.inv[i].add(k)
                self.coins[i] -= p
                self.coin_burn += p
                self.counts["shop_buys"] += 1
            return
        # coins (ASSUMPTION, see header): earn then maybe spend
        earn = sum(rng.choice((15, 20, 30)) for _ in range(rng.randint(3, 10)))
        if rng.random() < 0.3:
            earn += rng.choice((50, 125, 250))
        self.coins[i] += earn
        self.coin_earn += earn
        quarters = self.week // (CYCLE_WEEKS * 3) + 1
        catalog = [(f"b{j}", p) for j, p in enumerate(COIN_BASE_CATALOG)]
        catalog += [(f"q{q}{k}", p) for q in range(quarters) for k, p in enumerate(COIN_QUARTER_ITEMS)]
        ok = [(k, p) for k, p in catalog if k not in self.inv[i] and self.coins[i] >= p]
        if ok and rng.random() < sc.coin_spend:
            k, p = rng.choice(ok)
            self.inv[i].add(k)
            self.coins[i] -= p
            self.coin_burn += p

    def _scout_week(self, ids: list[int]) -> None:
        """scout-v2: at most one paid trip per club per week, at most one signing per trip."""
        sc, x = self.sc, self.xrng
        for i in ids:
            if self.coins[i] < SCOUT.fee_coins or x.random() >= sc.scout_trip:
                continue
            self.coins[i] -= SCOUT.fee_coins
            self.coin_burn += SCOUT.fee_coins
            self.coin_scout += SCOUT.fee_coins
            self.counts["scout_trips"] += 1
            if len(self.roster[i]) < MAX_ROSTER and self.purse[i] >= SCOUT.sign_price_lakh \
                    and x.random() < sc.scout_take:
                self.purse[i] -= SCOUT.sign_price_lakh
                self.burn_scout += SCOUT.sign_price_lakh
                pid = self._new_player(x.choice(ROLE_LIST), i, self.week, len(self.p_role))
                self.p_rating[pid] = x.randint(50, 62)  # real scout-v2 youth rating range
                self.roster[i].append(pid)
                self.minrole[i] = None
                self.counts["scouted"] += 1

    def _engaged_week(self, ids: list[int]) -> None:
        """Daily reward streak and rewarded videos, day by day for one week (real caps, assumed behaviour)."""
        sc, x = self.sc, self.xrng
        if not self._engaged():
            return
        if self.week % CYCLE_WEEKS == 0:
            for c in self.ads_cycle:
                c[0] = c[1] = 0
        for i in ids:
            if self.seen_week[i] != self.week - 1:
                self.streak[i] = 0  # dormant last week: the streak broke
            self.seen_week[i] = self.week
            _, p_open, views = ENGAGEMENT[self.eng[i]]
            if sc.ads_all_max or i in self.ring_clubs:
                p_open, views = 1.0, 99
            for _day in range(7):
                if x.random() >= p_open:
                    self.streak[i] = 0
                    continue
                if sc.daily_v1:
                    self.streak[i] += 1
                    amt = DAILY.amounts[(self.streak[i] - 1) % len(DAILY.amounts)]
                    self.coins[i] += amt
                    self.coin_earn += amt
                    self.coin_daily += amt
                if sc.ads_purse and views:
                    n = min(views, ADS.purse.per_day, sc.ads_purse_per_cycle - self.ads_cycle[i][0])
                    if n > 0:
                        self.ads_cycle[i][0] += n
                        self.purse[i] += n * sc.ads_purse_amount
                        self.mint_ads += n * sc.ads_purse_amount
                        self.counts["ad_views_purse"] += n
                if sc.ads_coins and views:
                    n = min(views, ADS.coins.per_day, ADS.coins.per_cycle - self.ads_cycle[i][1])
                    if n > 0:
                        self.ads_cycle[i][1] += n
                        self.coins[i] += n * ADS.coins.amount
                        self.coin_earn += n * ADS.coins.amount
                        self.coin_ads += n * ADS.coins.amount
                        self.counts["ad_views_coins"] += n

    def _season_rewards(self, ids: list[int]) -> None:
        if self.week % CYCLE_WEEKS != CYCLE_WEEKS - 1:
            return
        rng = self.rng
        today = self.week * 7
        for i in ids:
            if rng.random() >= self.sc.join_p:
                continue
            if self.sc.hosted_share and self.xrng.random() < self.sc.hosted_share:
                self.counts["hosted_unpaid"] += 1  # real season_run: a hosted league pays nobody
                continue
            size = rng.choice(tuple(REWARDS))
            champ, runner, part = REWARDS[size]
            rank = rng.randrange(size)
            amt = champ if rank == 0 else runner if rank == 1 else part
            dq = self.paid_days[i]
            while dq and dq[0] <= today - 30:
                dq.popleft()
            self.counts["seasons"] += 1
            if len(dq) >= REWARD_CAP_30D:
                self.counts["rewards_unpaid_cap"] += 1
                continue
            dq.append(today)
            self.purse[i] += amt
            self.mint_reward += amt

    def _releases(self, ids: list[int], p: float) -> None:
        rng = self.rng
        for i in ids:
            if len(self.roster[i]) >= 20 and rng.random() < p:
                for pid in sorted(self.roster[i], key=lambda q: self.p_rating[q]):
                    if self._legal_without(i, pid):
                        self._transfer(pid, i, -1)
                        self.pool.append(pid)
                        self.counts["releases"] += 1
                        break

    def _system_lots(self, ids: list[int]) -> None:
        if len(ids) < 2:
            return
        sc, rng = self.sc, self.rng
        free = sum(max(0, MAX_ROSTER - len(self.roster[i])) for i in range(sc.clubs) if self.exists[i])
        free += self.host_free  # real _quota counts every club, host clubs included
        quota = free * FREE_SLOT_QUOTA_PCT // 100
        lots = min(quota, sc.max_open * 7)
        for _ in range(lots):
            role = self._next_role()
            pid = self._take_pool(role)
            if pid is None:
                pid = self._new_player(role, -1, 0, len(self.p_role))
            self.p_owner[pid] = -1
            bidders = rng.sample(ids, min(12, len(ids)))
            res = self._run_auction(pid, None, feeder.SYSTEM_RESERVE_LAKH, bidders)
            if res is None:
                self.counts["sys_unsold"] += 1
                if pid not in self.pool:
                    self.pool.append(pid)
                continue
            price, buyer = res
            if pid in self.pool:
                self.pool.remove(pid)
            self.purse[buyer] -= price
            self.burn_system += price
            self._transfer(pid, -1, buyer)
            self.p_lock[pid] = 0
            self.counts["sys_sold"] += 1
            self._cp_sys.append(price)
            self._cp_all.append(price)
        while len(self.pool) > feeder.POOL_CAP:  # pool trim: oldest unsold players retire
            old = self.pool.pop(0)
            self.p_owner[old] = -2
            self.counts["trimmed"] += 1

    def _next_role(self) -> str:
        supply = {r: 0 for r in ROLE_LIST}
        for pid in self.pool:
            supply[self.p_role[pid]] += 1
        return min(supply, key=lambda r: (supply[r], ROLE_LIST.index(r)))

    def _take_pool(self, role: str) -> int | None:
        for pid in self.pool:
            if self.p_role[pid] == role:
                return pid
        return None

    def _flow(self, a: int, b: int) -> int:
        return self.pair_week.get((min(a, b), max(a, b)), 0)

    def _add_flow(self, a: int, b: int, amt: int) -> None:
        k = (min(a, b), max(a, b))
        self.pair_week[k] = self.pair_week.get(k, 0) + amt

    def _peer_listings(self, ids: list[int]) -> None:
        if len(ids) < 3:
            return
        sc, rng = self.sc, self.rng
        for s in ids:
            if rng.random() >= sc.list_p or len(self.roster[s]) <= MIN_ROSTER:
                continue
            cands = [p for p in self.roster[s] if self.p_lock[p] <= self.week]
            if not cands:
                continue
            pid = rng.choice(cands)
            if not self._legal_without(s, pid):
                continue
            reserve = max(PEER_RESERVE_MIN, min(PEER_RESERVE_MAX, round(
                _base_value(self.p_rating[pid]) * rng.uniform(0.5, 1.0))))
            res = self._run_auction(pid, s, reserve, rng.sample(ids, min(12, len(ids))))
            if res is None:
                self.counts["peer_unsold"] += 1
                continue
            price, buyer = res
            flow = self._flow(buyer, s)
            if flow > 0 and flow + price > sc.pair_cap:  # real settlement cancels as 'pair_cap'
                self.counts["peer_pair_cap"] += 1
                continue
            fee = fee_lakh(price)
            self.purse[buyer] -= price
            self.purse[s] += price - fee
            self.burn_fee_peer += fee
            self._add_flow(buyer, s, price)
            self._transfer(pid, s, buyer)
            self.counts["peer_sold"] += 1
            self._cp_all.append(price)

    def _trades(self, ids: list[int]) -> None:
        if len(ids) < 3:
            return
        sc, rng = self.sc, self.rng
        for a in ids:
            if rng.random() >= sc.trade_p:
                continue
            b = rng.choice(ids)
            if b == a:
                continue
            ya = [p for p in self.roster[a] if self.p_lock[p] <= self.week]
            xb = [p for p in self.roster[b] if self.p_lock[p] <= self.week]
            if not ya or not xb:
                continue
            x, y = rng.choice(xb), rng.choice(ya)
            gain = self.p_rating[x] - self._min_role(a).get(self.p_role[x], 58)
            if gain < 3:
                continue
            want = round(10 * (30 + 5 * gain + 0.45 * self.p_rating[x]))
            topup = max(0, min(MAX_TOPUP_LAKH, want - _base_value(self.p_rating[y])))
            fee = _fee(topup, sc.fee_pct_topup) if topup else 0
            if topup + fee > self.purse[a] or rng.random() >= 0.6:
                continue
            na = [p for p in self.roster[a] if p != y] + [x]
            nb = [p for p in self.roster[b] if p != x] + [y]
            if not (self._legal(na) and self._legal(nb)):
                continue
            if self._flow(a, b) + topup > sc.pair_cap or not self._recv_ok(b, topup):
                self.counts["trades_capped"] += 1
                continue
            self._do_swap(a, b, y, x, topup, fee)

    def _recv_ok(self, club: int, amt: int) -> bool:
        cap = self.sc.recv_topup_cap
        if not cap or amt <= 0:
            return True
        dq = self.recv_log.setdefault(club, deque())
        while dq and dq[0][0] <= self.week - CYCLE_WEEKS:
            dq.popleft()
        return sum(a for _, a in dq) + amt <= cap

    def _do_swap(self, a: int, b: int, y: int, x: int, topup: int, fee: int) -> None:
        if topup:
            self.recv_log.setdefault(b, deque()).append((self.week, topup))
        self.purse[a] -= topup + fee
        self.purse[b] += topup
        self.burn_fee_trade += fee
        self._add_flow(a, b, topup)
        if not topup and self.sc.swap_value_in_flow:
            self._add_flow(a, b, abs(_base_value(self.p_rating[y]) - _base_value(self.p_rating[x])))
        self.roster[a].remove(y)
        self.roster[b].remove(x)
        self.roster[a].append(x)
        self.roster[b].append(y)
        self.p_owner[x], self.p_owner[y] = a, b
        self.minrole[a] = self.minrole[b] = None
        self.counts["trades"] += 1

    def _collude(self) -> None:
        sc = self.sc
        for d, ben in self.ring_of.items():
            if not (self.exists[d] and self.exists[ben]):
                continue
            age = self.week - max(self.join_week[d], self.join_week[ben])
            if age < STARTER_LOCK_WEEKS:
                continue  # starter lock keeps all starting players untradable for 28 days
            cap_left = sc.pair_cap - self._flow(d, ben)
            # largest T with T + fee(T) <= purse
            t = min(cap_left, MAX_TOPUP_LAKH, self.purse[d])
            while t > 0 and t + _fee(t, sc.fee_pct_topup) > self.purse[d]:
                t -= 1
            if sc.recv_topup_cap:
                dq = self.recv_log.setdefault(ben, deque())
                while dq and dq[0][0] <= self.week - CYCLE_WEEKS:
                    dq.popleft()
                t = min(t, max(0, sc.recv_topup_cap - sum(a for _, a in dq)))
            junk_d = [p for p in self.roster[d] if self.p_lock[p] <= self.week]
            junk_b = [p for p in self.roster[ben] if self.p_lock[p] <= self.week]
            if t > 0 and junk_d and junk_b:
                y, x = min(junk_d, key=lambda p: self.p_rating[p]), min(junk_b, key=lambda p: self.p_rating[p])
                fee = _fee(t, sc.fee_pct_topup)
                self._do_swap(d, ben, y, x, t, fee)
                self.ring_funnel += t
            # zero top-up lopsided swap: donor's best same-role player for beneficiary's worst
            for role in ROLE_LIST:
                dp = [p for p in self.roster[d] if self.p_role[p] == role and self.p_lock[p] <= self.week]
                bp = [p for p in self.roster[ben] if self.p_role[p] == role and self.p_lock[p] <= self.week]
                if not dp or not bp:
                    continue
                best, worst = max(dp, key=lambda p: self.p_rating[p]), min(bp, key=lambda p: self.p_rating[p])
                if self.p_rating[best] > self.p_rating[worst] + 2:
                    if self._flow(d, ben) + abs(_base_value(self.p_rating[best]) - _base_value(self.p_rating[worst])) > sc.pair_cap and sc.swap_value_in_flow:
                        continue
                    self.ring_swap_value += _base_value(self.p_rating[best]) - _base_value(self.p_rating[worst])
                    self._do_swap(d, ben, best, worst, 0, 0)
                    break

    # ---- metrics & invariants --------------------------------------------------------------
    def _close_cycle(self, ids: list[int]) -> None:
        self.cycle_prices_all.append(self._cp_all)
        self.cycle_prices_sys.append(self._cp_sys)
        self._cp_all, self._cp_sys = [], []
        self.check_invariants()
        ex = [i for i in range(self.sc.clubs) if self.exists[i]]
        n_act = len(ids)
        total = sum(self.purse[i] for i in ex)
        srt = sorted((self.purse[i] for i in ex), reverse=True)
        k = max(1, len(ex) // 10)
        typical = statistics.median(self.cycle_prices_all[-1]) if self.cycle_prices_all[-1] else \
            float(feeder.SYSTEM_RESERVE_LAKH)
        act_p = sorted((self.purse[i] for i in ids), reverse=True)
        n_host = self.sc.platform_clubs
        with_hosts = sorted(srt + [self.host_purse // n_host] * n_host, reverse=True) if n_host else srt
        coins_act = sorted(self.coins[i] for i in ids)
        self.series.append(dict(
            week=self.week + 1, clubs=len(ex), active=n_act,
            liquid_active=sum(self.purse[i] >= LIQUID_THRESHOLD_LAKH for i in ids) / max(1, n_act),
            afford_typical=sum(self.purse[i] >= typical for i in ids) / max(1, n_act),
            full_squads=sum(len(self.roster[i]) == MAX_ROSTER for i in ids) / max(1, n_act),
            top10_share=sum(srt[:k]) / max(1, total),
            top10_share_active=sum(act_p[:max(1, n_act // 10)]) / max(1, sum(act_p)),
            gini=_gini(srt),
            dormant_share=sum(self.purse[i] for i in ex if not self.active[i]) / max(1, total),
            total_purse=total, median_purse=statistics.median(srt),
            price_all=statistics.median(self.cycle_prices_all[-1]) if self.cycle_prices_all[-1] else 0,
            price_sys=statistics.median(self.cycle_prices_sys[-1]) if self.cycle_prices_sys[-1] else 0,
            pool=len(self.pool),
            top10_share_hosts=sum(with_hosts[:max(1, len(with_hosts) // 10)]) / max(1, total + self.host_purse),
            host_purse_share=self.host_purse / max(1, total + self.host_purse),
            median_coins_active=statistics.median(coins_act) if coins_act else 0,
            shop_complete=sum(sum(k.startswith("s") for k in self.inv[i]) == len(SHOP_CATALOG) for i in ids)
            / max(1, n_act)))

    def check_invariants(self) -> None:
        ex = [i for i in range(self.sc.clubs) if self.exists[i]]
        assert min((self.purse[i] for i in ex), default=0) >= 0, "negative purse"
        assert min((self.coins[i] for i in ex), default=0) >= 0, "negative coins"
        minted = self.mint_welcome + self.mint_reward + self.mint_grant + self.mint_ads
        burned = self.burn_fee_peer + self.burn_fee_trade + self.burn_system + self.burn_scout
        assert sum(self.purse[i] for i in ex) + self.host_purse == minted - burned, "purse not conserved"
        assert sum(self.coins[i] for i in ex) + self.host_coins == self.coin_welcome + self.coin_earn - self.coin_burn
        owned = [p for i in ex for p in self.roster[i]]
        assert len(owned) == len(set(owned)), "player owned twice"
        assert all(self.p_owner[p] == i for i in ex for p in self.roster[i]), "owner mismatch"
        assert len(set(self.pool)) == len(self.pool) and all(self.p_owner[p] == -1 for p in self.pool)
        retired = sum(o == -2 for o in self.p_owner)
        assert len(owned) + len(self.pool) + retired == len(self.p_role) == self.counts["minted_players"]
        for i in ex:
            assert MIN_ROSTER <= len(self.roster[i]) <= MAX_ROSTER, "roster size"
        assert len(self.pool) <= feeder.POOL_CAP + 8

    def run(self) -> dict[str, Any]:
        for _ in range(self.sc.years * WEEKS_PER_YEAR):
            self.step()
        self.check_invariants()
        return self.summary()

    def summary(self) -> dict[str, Any]:
        ex = [i for i in range(self.sc.clubs) if self.exists[i]]
        s = self.series
        last = s[-13:] if len(s) >= 13 else s
        warm = [c for c in self.cycle_prices_all[2:] if c]
        meds = [statistics.median(c) for c in warm]
        moves = [m1 / m0 - 1 for m0, m1 in zip(meds, meds[1:]) if m0]
        sys_meds = [statistics.median(c) for c in self.cycle_prices_sys[2:] if c]
        sys_moves = [m1 / m0 - 1 for m0, m1 in zip(sys_meds, sys_meds[1:]) if m0]

        def avg(key: str) -> float:
            return statistics.fmean(x[key] for x in last) if last else 0.0
        minted = self.mint_welcome + self.mint_reward + self.mint_grant + self.mint_ads
        burned = self.burn_fee_peer + self.burn_fee_trade + self.burn_system + self.burn_scout
        ring_ben = statistics.fmean(self.purse[b] for b in self.beneficiaries) if self.beneficiaries else 0
        ring_don = statistics.fmean(self.purse[d] for d in self.ring_of) if self.ring_of else 0
        normal = [self.purse[i] for i in ex if i not in self.ring_clubs]
        strength = {}
        if self.beneficiaries:
            def squad_value(i: int) -> float:
                top = sorted((self.p_rating[p] for p in self.roster[i]), reverse=True)[:16]
                return statistics.fmean(top)
            strength = dict(ben_top16=statistics.fmean(squad_value(b) for b in self.beneficiaries),
                            normal_top16=statistics.fmean(squad_value(i) for i in ex if i not in self.ring_clubs))
        return dict(
            seed=self.seed, club_years=self.club_weeks / WEEKS_PER_YEAR, clubs=len(ex),
            liquid_active=avg("liquid_active"), afford_typical=avg("afford_typical"),
            full_squads=avg("full_squads"), top10_share=avg("top10_share"),
            top10_share_active=avg("top10_share_active"), gini=avg("gini"),
            dormant_share=avg("dormant_share"), median_purse=avg("median_purse"),
            median_move=statistics.median(abs(m) for m in moves) if moves else 0.0,
            move_in_band=(sum(abs(m) <= 0.2 for m in moves) / len(moves)) if moves else 1.0,
            move_worst=max((abs(m) for m in moves), default=0.0),
            sys_move_median=statistics.median(abs(m) for m in sys_moves) if sys_moves else 0.0,
            median_price=statistics.fmean(meds[-13:]) if meds else 0.0,
            minted_welcome=self.mint_welcome, minted_rewards=self.mint_reward,
            minted_grant=self.mint_grant, burn_fee_peer=self.burn_fee_peer,
            burn_fee_trade=self.burn_fee_trade, burn_system=self.burn_system,
            minted_ads=self.mint_ads, burn_scout=self.burn_scout, host_purse=self.host_purse,
            coin_daily=self.coin_daily, coin_ads=self.coin_ads, coin_scout=self.coin_scout,
            top10_share_hosts=avg("top10_share_hosts"), host_purse_share=avg("host_purse_share"),
            median_coins_active=avg("median_coins_active"), shop_complete=avg("shop_complete"),
            net=minted - burned, total_purse=sum(self.purse[i] for i in ex),
            purse_per_club_start=WELCOME_PURSE,
            purse_per_club_end=sum(self.purse[i] for i in ex) / max(1, len(ex)),
            coin_issue=self.coin_welcome + self.coin_earn, coin_welcome=self.coin_welcome,
            coin_earn=self.coin_earn, coin_burn=self.coin_burn,
            coins_held=sum(self.coins[i] for i in ex),
            counts=dict(self.counts), players_total=len(self.p_role),
            players_owned=sum(len(self.roster[i]) for i in ex), players_pool=len(self.pool),
            ring_funnel=self.ring_funnel, ring_swap_value=self.ring_swap_value,
            ring_ben_purse=ring_ben, ring_donor_purse=ring_don, strength=strength,
            normal_median_purse=statistics.median(normal) if normal else 0,
            ring_share=(sum(self.purse[b] for b in self.beneficiaries) / max(1, sum(self.purse[i] for i in ex))),
            series_tail=last[-1] if last else {})


def _gini(sorted_desc: list[int]) -> float:
    xs = sorted_desc[::-1]
    n, tot = len(xs), sum(xs)
    if n == 0 or tot == 0:
        return 0.0
    cum = sum((i + 1) * x for i, x in enumerate(xs))
    return (2 * cum) / (n * tot) - (n + 1) / n


# ---- scenarios -----------------------------------------------------------------------------
def scenarios(quick: bool = False) -> list[Scenario]:
    seeds = (11, 23) if quick else (11, 23, 37, 51, 73)
    clubs, years = (60, 1) if quick else (1000, 5)
    base = dict(clubs=clubs, years=years, seeds=seeds)
    return [
        Scenario("normal", "Reference-style normal play (churn 1.5%/cycle, release 55%, coin spend 30%).", **base),
        Scenario("high_churn", "Churn 8% per cycle (reference high_churn).", churn=0.08, **base),
        Scenario("low_spend", "Coin spend probability 10% (reference low_spend; purse side unchanged).",
                 coin_spend=0.10, **base),
        Scenario("no_spend", "Coin spend probability 0 (reference no_spend; purse side unchanged).",
                 coin_spend=0.0, **base),
        Scenario("low_release", "Release probability 15% per cycle (reference low_release).",
                 release=0.15, **base),
        Scenario("stress_onboarding_wave",
                 "STRESS: 20% of clubs exist at week 0, the other 80% join within 2 weeks at week 20.",
                 wave_start_week=20, wave_weeks=2, wave_share=0.8, **{**base, "years": years + 1}),
        Scenario("stress_collusion",
                 "STRESS: 20 rings (1 beneficiary + 4 donor sybils, 10% of clubs) funnel purse by "
                 "top-up swaps under the real 1500 L weekly pair cap and 5% fee, plus zero-top-up "
                 "lopsided swaps.", rings=max(1, clubs // 50), **base),
    ]


def mitigation_runs(quick: bool = False) -> list[Scenario]:
    seeds = (11, 23) if quick else (11, 23, 37)
    clubs, years = (60, 1) if quick else (1000, 5)
    b = dict(clubs=clubs, years=years, seeds=seeds, sens=True)
    col = dict(rings=max(1, clubs // 50), **b)
    return [
        Scenario("sens_collusion_baseline", "Collusion, production policy (3 seeds).", **col),
        Scenario("sens_collusion_cap500", "Collusion with pair cap 500 L/week.", pair_cap=500, **col),
        Scenario("sens_collusion_cap200", "Collusion with pair cap 200 L/week.", pair_cap=200, **col),
        Scenario("sens_collusion_swapflow",
                 "Collusion with the value gap of 0-top-up swaps counted toward pair flow.",
                 swap_value_in_flow=True, **col),
        Scenario("sens_collusion_cap500_swapflow", "Cap 500 L AND swap value counted.",
                 pair_cap=500, swap_value_in_flow=True, **col),
        Scenario("sens_collusion_recvcap1500", "Collusion + a club may receive at most 1500 L of top-ups per 28 days.",
                 recv_topup_cap=1500, **col),
        Scenario("sens_collusion_recvcap600", "Collusion + receive cap 600 L per 28 days.",
                 recv_topup_cap=600, **col),
        Scenario("sens_normal_v3grant_750_cap7000",
                 "Normal + contract V3 grant x10 (750 L/cycle, only while purse < 7000 L; NOT implemented).",
                 grant_per_cycle=750, grant_ceiling=7000, **b),
        Scenario("sens_normal_grant_300_cap7000", "Normal + 300 L/cycle while purse < 7000 L (NOT implemented).",
                 grant_per_cycle=300, grant_ceiling=7000, **b),
        Scenario("sens_normal_grant_150", "Normal + flat 150 L/cycle, no ceiling (NOT implemented).",
                 grant_per_cycle=150, **b),
        Scenario("sens_normal_grant_100", "Normal + flat 100 L/cycle, no ceiling (NOT implemented).",
                 grant_per_cycle=100, **b),
        Scenario("sens_normal_grant_50", "Normal + flat 50 L/cycle, no ceiling (NOT implemented).",
                 grant_per_cycle=50, **b),
        Scenario("sens_normal_grant750_flat", "Normal + flat 750 L/cycle no ceiling (NOT implemented).",
                 grant_per_cycle=750, **b),
    ]


def launch_runs(quick: bool = False) -> list[Scenario]:
    """The implemented policies whose flags are still off, one at a time and together (2027-01-01)."""
    seeds = (11, 23) if quick else (11, 23, 37, 51, 73)
    clubs, years = (60, 1) if quick else (1000, 5)
    b = dict(clubs=clubs, years=years, seeds=seeds)
    hosts = dict(platform_clubs=clubs // 4, hosted_share=0.5)  # seed_leagues 50 leagues + 200 pool per 1000
    coins = dict(daily_v1=True, shop_v1=True, ads_coins=True)
    bundle = dict(grant_per_cycle=GRANT.amount_lakh, grant_claim=0.8, ads_purse=True, scout_v2=True,
                  recv_topup_cap=settings.receive_cap_lakh, **hosts, **coins)
    small = dict(clubs=40 if quick else 100, years=1 if quick else 2, seeds=seeds)
    return [
        Scenario("normal", "Baseline: reference-style normal play, no launch policy on.", **b),
        Scenario("hosts", "Host clubs (1 per 4 player clubs) + half of player seasons hosted (pay nothing).",
                 **hosts, **b),
        Scenario("hosts_small_launch", "Early launch: 100 player clubs, 250 host clubs, 90% of seasons hosted.",
                 platform_clubs=250, hosted_share=0.9, **small),
        Scenario("grant_policy", f"{GRANT.version}: {GRANT.amount_lakh} L per 28 days, claimed by 80% of active clubs.",
                 grant_per_cycle=GRANT.amount_lakh, grant_claim=0.8, **b),
        Scenario("ads_v1_purse", "ads-v1 purse videos (25 L, 3/day, 20 per 28 days) with the assumed engagement mix.",
                 ads_purse=True, **b),
        Scenario("ads_v1_purse_max", "ads-v1 purse videos, every active club watches the maximum (upper bound).",
                 ads_purse=True, ads_all_max=True, **b),
        Scenario("ads_purse_8_per_cycle", "PROPOSAL: purse videos capped at 8 per 28 days (200 L max), engagement mix.",
                 ads_purse=True, ads_purse_per_cycle=8, **b),
        Scenario("coins_real", "Coins from real daily-v1 + ads-v1 Coin videos; real 8-item shop is the only sink.",
                 **coins, **b),
        Scenario("scout_v2", "scout-v2: weekly 20-Coin trip sent by 50% of clubs that can pay; 25% of trips sign "
                 "one prospect for 100 L.", scout_v2=True, **b),
        Scenario("scout_v2_coins", "scout-v2 with the real Coin faucets on (daily-v1, Coin videos, shop).",
                 scout_v2=True, **coins, **b),
        Scenario("scout_v2_grant_coins", "scout-v2 + grant-v1 + real Coin faucets + receive cap.",
                 scout_v2=True, grant_per_cycle=GRANT.amount_lakh, grant_claim=0.8,
                 recv_topup_cap=settings.receive_cap_lakh, **coins, **b),
        # founder decision 2027-01-01: with scouting on, the feeder lists no "New talent" (policy v2-scout-only)
        # and released players leave the game; max_open=0 models both (no system lots, the pool is trimmed).
        Scenario("scout_only", "scout-v2 with NO New talent lots (v2-scout-only): scouting is the only new-player "
                 "source.", scout_v2=True, max_open=0, **b),
        Scenario("scout_only_coins", "scout-v2, no New talent, real Coin faucets on.", scout_v2=True, max_open=0,
                 **coins, **b),
        Scenario("scout_only_grant_coins", "scout-v2, no New talent, grant-v1 + real Coin faucets + receive cap.",
                 scout_v2=True, max_open=0, grant_per_cycle=GRANT.amount_lakh, grant_claim=0.8,
                 recv_topup_cap=settings.receive_cap_lakh, **coins, **b),
        Scenario("scout_only_coins_take50", "SENSITIVITY: scout_only_coins with half of trips ending in a signing.",
                 scout_v2=True, max_open=0, scout_take=0.5, **coins, **b),
        Scenario("launch_bundle", "Everything implemented switched on together: hosts, grant, daily, shop, "
                 "purse and Coin videos, scouting, receive cap 600 L.", **bundle, **b),
        Scenario("launch_bundle_ads8", "Bundle with the PROPOSED 8 purse videos per 28 days.",
                 **{**bundle, "ads_purse_per_cycle": 8}, **b),
        Scenario("launch_bundle_collusion", "Bundle + 20 collusion rings whose sybil donors watch every video "
                 "and claim every grant; receive cap 600 L.", rings=max(1, clubs // 50), **bundle, **b),
        # candidate switch-on orders (what to propose to the founder)
        Scenario("cand_grant_coins", "CANDIDATE: grant + daily + shop + Coin videos + receive cap (no purse videos, "
                 "no scouting, no hosts).", grant_per_cycle=GRANT.amount_lakh, grant_claim=0.8,
                 recv_topup_cap=settings.receive_cap_lakh, **coins, **b),
        Scenario("cand_grant_coins_hosts", "CANDIDATE: the above + host clubs with half of seasons hosted.",
                 grant_per_cycle=GRANT.amount_lakh, grant_claim=0.8, recv_topup_cap=settings.receive_cap_lakh,
                 **hosts, **coins, **b),
        Scenario("cand_grant_coins_hosts_ads8", "CANDIDATE: the above + purse videos capped at 8 per 28 days.",
                 grant_per_cycle=GRANT.amount_lakh, grant_claim=0.8, recv_topup_cap=settings.receive_cap_lakh,
                 ads_purse=True, ads_purse_per_cycle=8, **hosts, **coins, **b),
        Scenario("cand_grant_coins_scout", "CANDIDATE: grant + Coins + receive cap + scouting (no hosts, no purse videos).",
                 grant_per_cycle=GRANT.amount_lakh, grant_claim=0.8, recv_topup_cap=settings.receive_cap_lakh,
                 scout_v2=True, **coins, **b),
        Scenario("cand_small_launch_grant", "CANDIDATE, early launch: 100 player clubs, 250 hosts, 90% hosted, + grant.",
                 platform_clubs=250, hosted_share=0.9, grant_per_cycle=GRANT.amount_lakh, grant_claim=0.8, **small),
        Scenario("cand_small_launch_grant_ads8", "CANDIDATE, early launch: the above + purse videos capped at 8 per "
                 "28 days.", platform_clubs=250, hosted_share=0.9, grant_per_cycle=GRANT.amount_lakh, grant_claim=0.8,
                 ads_purse=True, ads_purse_per_cycle=8, **small),
    ]


def tune_runs(quick: bool = False, amounts: tuple[int, ...] = (100, 150, 200, 250, 300)) -> list[Scenario]:
    """Grant sweep with NO ads, NO scouting, NO daily/shop (2027-01-01 founder: tune, then decide). Each amount is
    checked at early launch (100 clubs, 250 hosts, 90% hosted), at scale with hosts, at scale without hosts, and
    against collusion rings with the receive cap. The smallest amount passing every gate at worst seed wins."""
    seeds = (11, 23) if quick else (11, 23, 37, 51, 73)
    clubs, years = (60, 1) if quick else (1000, 5)
    b = dict(clubs=clubs, years=years, seeds=seeds)
    small = dict(clubs=40 if quick else 100, years=1 if quick else 2, seeds=seeds)
    cap = dict(recv_topup_cap=settings.receive_cap_lakh)
    out: list[Scenario] = []
    for g in amounts:
        gr = dict(grant_per_cycle=g, grant_claim=0.8, **cap)
        out += [
            Scenario(f"tune_{g}_small", f"Early launch, grant {g} L/28d, receive cap: 100 clubs, 250 hosts, 90% hosted.",
                     platform_clubs=250, hosted_share=0.9, **gr, **small),
            Scenario(f"tune_{g}_hosts", f"Scale, grant {g} L/28d + receive cap, host clubs, half hosted.",
                     platform_clubs=clubs // 4, hosted_share=0.5, **gr, **b),
            Scenario(f"tune_{g}_normal", f"Scale, grant {g} L/28d + receive cap, no hosts.", **gr, **b),
            Scenario(f"tune_{g}_collusion", f"Scale, grant {g} L/28d + receive cap, collusion rings claim every grant.",
                     rings=max(1, clubs // 50), **gr, **b),
        ]
    return out


def run_scenario(sc: Scenario) -> dict[str, Any]:
    runs = [Sim(sc, s).run() for s in sc.seeds]
    return dict(scenario=sc, runs=runs)


# ---- reporting -----------------------------------------------------------------------------
GATES: list[tuple[str, str, str, Any]] = [
    ("liquid_active", "Purse affordability: active clubs with purse >= 1000 L (target >= 85%)", ">=0.85", lambda v: v >= 0.85),
    ("full_squads", "Active clubs with full squads of 22 (target < 40%)", "<0.40", lambda v: v < 0.40),
    ("median_move", "Median |price move| per 28-day cycle (target <= 20%)", "<=0.20", lambda v: v <= 0.20),
    ("top10_share", "Top-decile purse share, all clubs (target <= 25%)", "<=0.25", lambda v: v <= 0.25),
]


def _mean(runs: list[dict[str, Any]], k: str) -> float:
    return statistics.fmean(r[k] for r in runs)


def _worst(runs: list[dict[str, Any]], k: str) -> float:
    good_low = k in ("liquid_active",)
    vals = [r[k] for r in runs]
    return min(vals) if good_low else max(vals)


def gate_table(res: dict[str, Any]) -> tuple[list[str], dict[str, bool]]:
    runs = res["runs"]
    lines, verdict = [], {}
    for key, label, thr, ok in GATES:
        worst = _worst(runs, key)
        passed = bool(ok(worst))
        verdict[key] = passed
        lines.append(f"  {'PASS' if passed else 'FAIL'}  {label}\n"
                     f"        mean {_mean(runs, key):.3f}  worst-seed {worst:.3f}  (threshold {thr})")
    return lines, verdict


def fmt_scenario(res: dict[str, Any]) -> str:
    sc: Scenario = res["scenario"]
    runs = res["runs"]
    cy = sum(r["club_years"] for r in runs)
    out = [f"=== {sc.name}  [{len(runs)} seeds, {cy:,.0f} club-years, {sc.clubs} clubs]",
           f"  {sc.description}", "  GATE METRICS (final 13 cycles; verdict uses the worst seed)"]
    g, _ = gate_table(res)
    out += g
    m = lambda k: _mean(runs, k)
    c = lambda k: statistics.fmean(r["counts"][k] for r in runs)
    out += [
        f"  Other: afford typical lot {m('afford_typical'):.3f} | share of cycles within +-20%: "
        f"{m('move_in_band'):.3f} | worst cycle move {_worst(runs, 'move_worst'):.3f} | "
        f"system-lot median move {m('sys_move_median'):.3f}",
        f"  Top-decile share (active only) {m('top10_share_active'):.3f} | Gini {m('gini'):.3f} | "
        f"dormant clubs hold {m('dormant_share'):.3f} of all purse | median purse {m('median_purse'):.0f} L "
        f"| median sale price {m('median_price'):.0f} L",
        f"  Purse per club: start {WELCOME_PURSE} L -> end {m('purse_per_club_end'):.0f} L "
        f"(mean over seeds, includes dormant)",
        f"  Purse minted (mean/seed): welcome {m('minted_welcome'):,.0f} + season rewards "
        f"{m('minted_rewards'):,.0f} + grant {m('minted_grant'):,.0f} + videos {m('minted_ads'):,.0f} = "
        f"{m('minted_welcome') + m('minted_rewards') + m('minted_grant') + m('minted_ads'):,.0f} L",
        f"  Purse burned (mean/seed): peer fee {m('burn_fee_peer'):,.0f} + trade fee {m('burn_fee_trade'):,.0f} "
        f"+ system-lot sales {m('burn_system'):,.0f} + scouting {m('burn_scout'):,.0f} = "
        f"{m('burn_fee_peer') + m('burn_fee_trade') + m('burn_system') + m('burn_scout'):,.0f} L; net {m('net'):,.0f} L",
        f"  Coins (mean/seed): issued {m('coin_issue'):,.0f} (welcome {m('coin_welcome'):,.0f}, {'real daily/video' if sc.daily_v1 or sc.ads_coins or sc.shop_v1 else 'assumed'} earn "
        f"{m('coin_earn'):,.0f}) vs sunk {m('coin_burn'):,.0f}; held at end {m('coins_held'):,.0f}",
        f"  Activity (mean/seed): system lots sold {c('sys_sold'):.0f} / unsold {c('sys_unsold'):.0f}; peer "
        f"sold {c('peer_sold'):.0f} / unsold {c('peer_unsold'):.0f} / pair-cap cancelled {c('peer_pair_cap'):.0f}; "
        f"trades {c('trades'):.0f}; releases {c('releases'):.0f}; players minted {c('minted_players'):.0f}, "
        f"pool-trim retired {c('trimmed'):.0f}; season rewards blocked by 30-day cap {c('rewards_unpaid_cap'):.0f}",
        "  Conservation: PASS (asserted every cycle in every seed: purse == minted - burned, coins "
        "balanced, no negative balance, players unique and minted == owned + pool + retired, "
        "roster 16..22)"]
    if sc.rings:
        ring_clubs = sc.rings * (1 + sc.ring_donors)
        out += [
            f"  COLLUSION: {sc.rings} rings, {ring_clubs} clubs. Funnelled by top-up swaps (mean/seed): "
            f"{m('ring_funnel'):,.0f} L; beneficiary purse end {m('ring_ben_purse'):,.0f} L vs normal "
            f"median {m('normal_median_purse'):,.0f} L; donors end {m('ring_donor_purse'):,.0f} L; "
            f"beneficiaries hold {m('ring_share'):.3f} of all purse; value moved by zero-top-up "
            f"lopsided swaps {m('ring_swap_value'):,.0f} L-equivalent",
            "           top-16 squad rating beneficiary "
            f"{statistics.fmean(r['strength']['ben_top16'] for r in runs):.1f} vs normal club "
            f"{statistics.fmean(r['strength']['normal_top16'] for r in runs):.1f}"]
    return "\n".join(out)


def fmt_sens(res: dict[str, Any]) -> str:
    sc: Scenario = res["scenario"]
    runs = res["runs"]
    m = lambda k: _mean(runs, k)
    row = (f"  {sc.name:<34} liquid {m('liquid_active'):.3f}  full {m('full_squads'):.3f}  "
           f"top10 {m('top10_share'):.3f}  gini {m('gini'):.3f}  median move {m('median_move'):.3f}  "
           f"purse/club {m('purse_per_club_end'):.0f}")
    if sc.rings:
        row += (f"\n  {'':<34} ring funnel {m('ring_funnel'):,.0f} L, beneficiary purse "
                f"{m('ring_ben_purse'):,.0f} L, swap value moved {m('ring_swap_value'):,.0f} L, "
                f"top-16 rating gap "
                f"{statistics.fmean(r['strength']['ben_top16'] - r['strength']['normal_top16'] for r in runs):+.2f}")
    return row


def fmt_launch(res: dict[str, Any]) -> str:
    sc: Scenario = res["scenario"]
    runs = res["runs"]
    m = lambda k: _mean(runs, k)
    c = lambda k: statistics.fmean(r["counts"][k] for r in runs)
    act_cy = sum(r["club_years"] for r in runs) / len(runs)
    out = [fmt_scenario(res),
           f"  Launch faucets (mean/seed): ad purse {m('minted_ads'):,.0f} L ({c('ad_views_purse'):,.0f} videos), "
           f"grant {m('minted_grant'):,.0f} L ({c('grants'):,.0f} claims), season rewards {m('minted_rewards'):,.0f} L "
           f"(hosted, unpaid {c('hosted_unpaid'):,.0f}); scouting burned {m('burn_scout'):,.0f} L "
           f"({c('scouted'):,.0f} signed from {c('scout_trips'):,.0f} trips, {m('coin_scout'):,.0f} Coins burned)",
           f"  Per club-year: ad purse {m('minted_ads') / max(1, act_cy):,.0f} L, grant "
           f"{m('minted_grant') / max(1, act_cy):,.0f} L, season rewards {m('minted_rewards') / max(1, act_cy):,.0f} L"]
    if sc.platform_clubs:
        out.append(f"  Host clubs: {sc.platform_clubs} hold {m('host_purse'):,.0f} L that can never be spent "
                   f"({m('host_purse_share'):.3f} of all purse); top-decile share counting hosts "
                   f"{m('top10_share_hosts'):.3f} vs player clubs only {m('top10_share'):.3f}")
    if sc.daily_v1 or sc.ads_coins or sc.shop_v1:
        out.append(f"  Coins: daily {m('coin_daily'):,.0f} + videos {m('coin_ads'):,.0f} issued, shop sank "
                   f"{m('coin_burn'):,.0f} ({c('shop_buys'):,.0f} items); median active club holds "
                   f"{m('median_coins_active'):,.0f} Coins; {m('shop_complete'):.3f} of active clubs own the "
                   f"whole shop ({sum(SHOP_CATALOG)} Coins)")
    return "\n".join(out)


def build_launch_report(quick: bool = False, tune: bool = False) -> tuple[str, list[dict[str, Any]]]:
    res = [run_scenario(s) for s in (tune_runs(quick) if tune else launch_runs(quick))]
    lines = ["GRANT TUNING SWEEP (no ads, no scouting, no daily/shop; SYNTHETIC)" if tune else
             "LAUNCH POLICIES (implemented in backend/app, every flag OFF; SYNTHETIC)",
             f"  grant {GRANT.version}: {GRANT.amount_lakh} L / {GRANT.cycle_days} days; daily {DAILY.version}: "
             f"{DAILY.amounts} Coins; ads {ADS.version}: purse {ADS.purse.amount} L x {ADS.purse.per_day}/day, "
             f"{ADS.purse.per_cycle}/28 days, Coins {ADS.coins.amount} x {ADS.coins.per_day}/day, "
             f"{ADS.coins.per_cycle}/28 days; scout {SCOUT.version}: {SCOUT.fee_coins} Coins per weekly trip, {SCOUT.sign_price_lakh} L per signing; "
             f"shop {SHOP_CATALOG}; receive cap {settings.receive_cap_lakh} L / {settings.receive_cap_days} days", ""]
    verdicts: dict[str, dict[str, bool]] = {}
    for r in res:
        lines += [fmt_launch(r), ""]
        verdicts[r["scenario"].name] = gate_table(r)[1]
    lines += ["LAUNCH GATE SUMMARY (worst seed; PASS/FAIL)",
              f"  {'scenario':<26}" + "".join(f"{k:>16}" for k, *_ in GATES)]
    for name, v in verdicts.items():
        lines.append(f"  {name:<26}" + "".join(f"{'PASS' if v[k] else 'FAIL':>16}" for k, *_ in GATES))
    return "\n".join(lines) + "\n", res


def build_report(quick: bool = False) -> tuple[str, dict[str, Any]]:
    main = [run_scenario(s) for s in scenarios(quick)]
    sens = [run_scenario(s) for s in mitigation_runs(quick)]
    total_cy = sum(r["club_years"] for m_ in main for r in m_["runs"])
    lines = ["BOUNDARY ECONOMY SIMULATION REPORT (SYNTHETIC, offline Monte Carlo)",
             "Generated by backend/dev/economy_sim.py. Not a forecast. Production policies unchanged.",
             f"Total synthetic club-years in the {len(main)} gate scenarios: {total_cy:,.0f}", "",
             "REAL POLICIES IMPORTED FROM backend/app",
             f"  welcome purse {WELCOME_PURSE} L, welcome coins {WELCOME_COINS}; fee 5% half-even min 1 (core/money.py); "
             f"bid step tiers 5/10/25 (min_increment); season REWARDS {REWARDS}, cap {REWARD_CAP_30D} paid/30d;",
             f"  system lots: reserve {feeder.SYSTEM_RESERVE_LAKH} L, {feeder.SYSTEM_HOURS} h, quota "
             f"{feeder.QUOTA_PCT}% (cap {feeder.QUOTA_CAP_PCT}%) of free slots, batch {feeder.BATCH}, max open "
             f"{feeder.MAX_OPEN}, pool cap {feeder.POOL_CAP}; trades: <= {MAX_PER_SIDE} per side, top-up <= "
             f"{MAX_TOPUP_LAKH} L, {DAILY_OFFER_CAP} offers/24h, fee on top-up; pair weekly cap "
             f"{PAIR_WEEKLY_CAP_LAKH} L; roster {MIN_ROSTER}..{MAX_ROSTER}; starter lock {STARTER_LOCK_DAYS} days;",
             f"  copied: peer reserve range {PEER_RESERVE_MIN}..{PEER_RESERVE_MAX} L (auctions.py:68).", "",
             "ASSUMPTIONS (every behavioural input is an assumption)"]
    lines += [f"  {i + 1}. {a}" for i, a in enumerate(ASSUMPTIONS)]
    lines += ["", "SCENARIOS", ""]
    verdicts: dict[str, dict[str, bool]] = {}
    for res in main:
        lines += [fmt_scenario(res), ""]
        verdicts[res["scenario"].name] = gate_table(res)[1]
    lines += ["GATE SUMMARY (worst seed; PASS/FAIL)",
              f"  {'scenario':<26}" + "".join(f"{k:>16}" for k, *_ in GATES)]
    for name, v in verdicts.items():
        lines.append(f"  {name:<26}" + "".join(f"{'PASS' if v[k] else 'FAIL':>16}" for k, *_ in GATES))
    lines += ["", "MITIGATION SENSITIVITY (parameters changed in the SIM ONLY, 3 seeds; production policy untouched)"]
    lines += [fmt_sens(r) for r in sens]
    return "\n".join(lines) + "\n", dict(main=main, sens=sens)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--out", default="")
    ap.add_argument("--quick", action="store_true")
    ap.add_argument("--json", default="")
    ap.add_argument("--launch", action="store_true", help="only the launch-policy scenarios")
    ap.add_argument("--tune", action="store_true", help="grant sweep without ads (purse_grant tuning)")
    a = ap.parse_args()
    if a.launch or a.tune:
        text, lres = build_launch_report(a.quick, tune=a.tune)
        data: dict[str, Any] = {"launch": lres}
    else:
        text, data = build_report(a.quick)
    sys.stdout.write(text)
    if a.out:
        with open(a.out, "w", encoding="utf-8") as fh:
            fh.write(text)
    if a.json:
        slim = {k: [dict(name=r["scenario"].name, runs=r["runs"]) for r in v] for k, v in data.items()}
        with open(a.json, "w", encoding="utf-8") as fh:
            json.dump(slim, fh, default=str)


if __name__ == "__main__":
    main()

