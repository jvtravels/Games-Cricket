"""Market intelligence (MI-01..12): guidance for a buyer, built only from public data and public rules.

Read-only. Nothing here moves purse or players or changes an engine. Sources:
- comparable sales and the fair-value range: the same peer-sale query as auctions.typical_price;
- development: the public training and aging rules of the frozen engine (training_points, the
  4-point growth cap per cycle, declines from age 30); the private retirement age is never used;
- phase signals: the bowler-choice score and batting edge the engine uses (identical in v3 to v6),
  shown as a relative comparison with the club's own players, never as a predicted result;
- budget: the caller's own ledger balances and own reservation.
Other clubs appear only as aggregate prices: no club, bidder or maximum is ever exposed."""
import statistics
from collections.abc import Sequence
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.core.money import fee_lakh
from app.domains.market.auctions import (
    TYPICAL_MAX_SALES,
    TYPICAL_RATING_BAND,
    TYPICAL_WINDOW_DAYS,
    _min_next,
    typical_price,
)
from app.domains.market.discovery import ROLE_TEMPLATE
from app.domains.players.starter import MAX_ROSTER
from app.engine.v3 import engine as v3

ATTRS = ("batting", "bowling", "fielding", "pace_handling", "spin_handling", "power", "accuracy", "composure")
BOWLING_ROLES = ("Fast bowler", "Spinner", "All-rounder")
PRIME_END_AGE = 30  # engine aging: power, fielding (and a fast bowler's bowling) drop from this age
MAX_GAIN_PER_CYCLE = 4  # engine training: at most 4 skill points per 4-week cycle
NEAR_CEILING = 2  # potential minus rating at or below this: little room left to train
COMPARABLES_SHOWN = 8
TREND_WEEKS = 4
TREND_MIN_SALES = 3
BANDS = ((0, 59, "<60"), (60, 69, "60-69"), (70, 79, "70-79"), (80, 100, "80+"))
REVIEW_ROWS = 20
PLAYER_COLS = "id, name, role, age, rating, potential, club_id, status, " + ", ".join(ATTRS)


def _death(p: Any) -> float:
    """The engine's bowler-choice score late in a defended innings: accuracy weighs 35%, a fast bowler
    gets +3 from the 16th over."""
    return float(p.bowling + (p.accuracy - p.bowling) * 0.35 + (3 if p.role == "Fast bowler" else 0))


def _bat(p: Any, handling: str) -> float:
    """The batting half of the engine's per-ball edge against one bowling type."""
    return float(p.batting * 0.55 + getattr(p, handling) * 0.25 + p.power * 0.2)


SIGNALS: dict[str, tuple[str, str, Any, tuple[str, ...] | None]] = {
    # key: (label, why it matters in the engine, value function, roles it applies to; None = batters)
    "death_overs": ("Death overs", ("Bowler choice late in an innings favours accuracy, and fast bowlers get "
                                    "a boost from over 16."), _death, BOWLING_ROLES),
    "control": ("Control", "Accuracy cuts extras and weighs more when you bowl to defend.",
                lambda p: float(p.accuracy), BOWLING_ROLES),
    "vs_pace": ("Against pace", "Batting, pace handling and power set the edge against fast bowlers.",
                lambda p: _bat(p, "pace_handling"), None),
    "vs_spin": ("Against spin", "Batting, spin handling and power set the edge against spinners.",
                lambda p: _bat(p, "spin_handling"), None),
    "pressure": ("Under pressure", "Composure shifts every ball when wickets fall or the required rate climbs.",
                 lambda p: float(p.composure), ()),
}


def _signals(p: Any, squad: Sequence[Any]) -> list[dict[str, Any]]:
    bowler = p.role in BOWLING_ROLES
    batter = p.role not in ("Fast bowler", "Spinner")
    out = []
    for key, (label, why, fn, roles) in SIGNALS.items():
        if roles is None and not batter or roles and not bowler:
            continue
        peers = [q for q in squad if (roles is None and q.role not in ("Fast bowler", "Spinner"))
                 or (roles and q.role in roles) or roles == ()]
        vals = [fn(q) for q in peers]
        v = fn(p)
        out.append({"key": key, "label": label, "why": why, "value": round(v, 1),
                    "squad_best": round(max(vals), 1) if vals else None,
                    "rank": 1 + sum(1 for x in vals if x > v)})
    return out


def _risks(p: Any, a: Any, val: dict[str, Any], fit: dict[str, Any], budget: dict[str, Any]) -> list[dict[str, str]]:
    r: list[dict[str, str]] = []

    def add(code: str, severity: str, msg: str) -> None:
        r.append({"code": code, "severity": severity, "text": msg})

    if budget["squad_size"] + budget["other_reservations"] >= budget["squad_max"]:
        add("squad_full", "warn", f"Your squad is full ({budget['squad_max']} including leading bids). "
            "Sell or release a player before you can win this one.")
    if budget["min_next_bid_lakh"] > budget["purse_available"] + budget["held_here"]:
        add("purse", "warn", "The next bid is more than your available purse.")
    if p.age >= PRIME_END_AGE:
        add("age_decline", "warn" if p.age >= 33 else "info",
            f"Aged {p.age}: power and fielding drop by 1 each year from 30"
            + (", and so does a fast bowler's bowling" if p.role == "Fast bowler" else "")
            + (", and batting from 34" if p.age >= 33 else "") + ". Training gains are slower too.")
    if p.potential - p.rating <= NEAR_CEILING:
        add("near_ceiling", "info", f"Potential {p.potential} is close to the rating: little room to improve.")
    high = val["high_lakh"]
    if high is not None and a.current_price_lakh > high:
        add("above_range", "warn", f"The price is above the usual range for similar players (up to {high}L).")
    if high is not None and a.buy_now_lakh is not None and a.buy_now_lakh > high:
        add("buy_now_high", "info", f"Buy now ({a.buy_now_lakh}L) is above the usual range.")
    if val["confidence"] != "normal":
        n = val["sample_size"]
        add("thin_market", "info", f"No similar player has sold in {val['window_days']} days, so there is no value "
            "guide yet." if n == 0 else f"Only {n} similar sale{'' if n == 1 else 's'} in {val['window_days']} days: "
            "treat the value guide as rough.")
    if fit["owned_in_role"] >= fit["template_in_role"] and fit["rank_in_role"] > fit["owned_in_role"]:
        add("role_covered", "info", f"You already have {fit['owned_in_role']} {fit['role']} players and this one "
            "would be the lowest rated of them.")
    return r


def auction_insight(conn: Connection, me: UUID, auction_id: UUID) -> dict[str, Any]:
    a = conn.execute(text("select id, player_id, status, current_price_lakh, buy_now_lakh, reserve_lakh, bid_count "
                          "from auctions a where id=:a"), {"a": auction_id}).first()
    if a is None:
        raise ApiError(404, Reason.NOT_FOUND, "Auction not found.")
    p = conn.execute(text(f"select {PLAYER_COLS} from players where id=:p"), {"p": a.player_id}).one()
    val = typical_price(conn, p.id)
    comps = conn.execute(text(
        "select p.id, p.name, p.role, p.age, p.rating, a.current_price_lakh as price, a.updated_at as at "
        "from auctions a join players p on p.id=a.player_id "
        "where a.status='sold' and a.kind='peer' and p.role=:r and abs(p.rating-:g) <= :band and p.id<>:me "
        f"and a.updated_at > now() - interval '{TYPICAL_WINDOW_DAYS} days' "
        "order by a.updated_at desc limit :lim"),
        {"r": p.role, "g": p.rating, "band": TYPICAL_RATING_BAND, "me": p.id,
         "lim": min(COMPARABLES_SHOWN, TYPICAL_MAX_SALES)}).all()
    bal = {r.kind: int(r.balance) for r in conn.execute(text(
        "select kind, balance from ledger_accounts where club_id=:c and currency='purse'"), {"c": me})}
    held = conn.execute(text("select max_lakh from reservations where auction_id=:a and club_id=:c "
                             "and status='active'"), {"a": a.id, "c": me}).scalar()
    other_res = conn.execute(text("select count(*) from reservations where club_id=:c and status='active' "
                                  "and auction_id<>:a"), {"c": me, "a": a.id}).scalar_one()
    squad = conn.execute(text(f"select {PLAYER_COLS} from players where club_id=:c and status='owned' "
                              "and id<>:p"), {"c": me, "p": p.id}).all()
    budget = {"purse_available": bal.get("available", 0), "purse_reserved": bal.get("escrow", 0),
              "held_here": int(held or 0), "min_next_bid_lakh": _min_next(a.reserve_lakh, a.current_price_lakh, a.bid_count),
              "squad_size": len(squad), "squad_max": MAX_ROSTER}
    same = sorted((q for q in squad if q.role == p.role), key=lambda q: (q.rating, str(q.id)))
    fit = {"role": p.role, "owned_in_role": len(same), "template_in_role": ROLE_TEMPLATE[p.role],
           "rank_in_role": 1 + sum(1 for q in same if q.rating > p.rating)}
    weakest = same[0] if same else None
    room = max(0, p.potential - p.rating)
    dev = {"rating": p.rating, "potential": p.potential, "room": room,
           "xp_per_session": v3.training_points(p.age),  # type: ignore[no-untyped-call]
           "prime_years_left": max(0, PRIME_END_AGE - p.age), "declining": p.age >= PRIME_END_AGE,
           "max_gain_per_cycle": MAX_GAIN_PER_CYCLE,
           "note": ("No room left to train." if room == 0 else
                    f"Up to {room} more points through training, at most {MAX_GAIN_PER_CYCLE} every 4 weeks. "
                    + ("Young players learn fastest." if p.age <= 25 else
                       "Gains slow with age." if p.age < PRIME_END_AGE else "Aging now offsets some gains."))}
    return {
        "auction_id": a.id, "player_id": p.id, "valuation": val,
        "comparables": [{"player_id": c.id, "name": c.name, "role": c.role, "age": c.age, "rating": c.rating,
                         "price_lakh": int(c.price), "sold_at": c.at} for c in comps],
        "budget": budget, "development": dev, "fit": fit,
        "replacement": None if weakest is None else {
            "player_id": weakest.id, "name": weakest.name, "age": weakest.age, "rating": weakest.rating,
            "deltas": {k: int(getattr(p, k) - getattr(weakest, k)) for k in ATTRS}},
        "signals": _signals(p, squad),
        "risks": _risks(p, a, val, fit, {**budget, "other_reservations": int(other_res)}),
    }


def compare(conn: Connection, me: UUID, ids: list[UUID]) -> dict[str, Any]:
    """Side by side attributes of 2-3 players the caller may see in full: its own players and players in
    an open auction. Other clubs' unlisted players stay private (their potential is not public)."""
    rows = {r.id: r for r in conn.execute(text(
        f"select {PLAYER_COLS}, (select a.id from auctions a where a.player_id=p.id and a.status='open' "
        "limit 1) as auction_id from players p where id = any(:i)"), {"i": ids})}
    out = []
    for pid in ids:
        r = rows.get(pid)
        mine = r is not None and r.club_id == me and r.status == "owned"
        if r is None or not (mine or r.auction_id is not None):
            raise ApiError(404, Reason.NOT_FOUND, "Player not found.")
        out.append({"id": r.id, "name": r.name, "role": r.role, "age": r.age, "rating": r.rating,
                    "potential": r.potential, **{k: getattr(r, k) for k in ATTRS},
                    "mine": mine, "auction_id": r.auction_id})
    return {"players": out}


def _band(rating: int) -> str:
    return next(label for lo, hi, label in BANDS if lo <= rating <= hi)


def trends(conn: Connection) -> dict[str, Any]:
    """Median final price of peer sales by role and rating band over the last TREND_WEEKS weeks, with
    a week-by-week split. A price is shown only with at least TREND_MIN_SALES sales behind it."""
    rows = conn.execute(text(
        "select p.role, p.rating, a.current_price_lakh as price, "
        "floor(extract(epoch from now() - a.updated_at) / 604800)::int as ago "
        "from auctions a join players p on p.id=a.player_id where a.status='sold' and a.kind='peer' "
        f"and a.updated_at > now() - interval '{TREND_WEEKS * 7} days'")).all()
    cells: dict[tuple[str, str], list[Any]] = {}
    for r in rows:
        cells.setdefault((r.role, _band(r.rating)), []).append(r)

    def med(xs: list[int]) -> int | None:
        return int(statistics.median_low(xs)) if len(xs) >= TREND_MIN_SALES else None

    order = {r: i for i, r in enumerate(ROLE_TEMPLATE)}
    bands = [b[2] for b in BANDS]
    out = []
    for (role, band), rs in sorted(cells.items(), key=lambda kv: (order.get(kv[0][0], 99), bands.index(kv[0][1]))):
        weeks = []
        for ago in range(TREND_WEEKS - 1, -1, -1):  # oldest first, this week last
            xs = [int(x.price) for x in rs if min(x.ago, TREND_WEEKS - 1) == ago]
            weeks.append({"weeks_ago": ago, "sales": len(xs), "median_lakh": med(xs)})
        out.append({"role": role, "band": band, "sales": len(rs), "median_lakh": med([int(x.price) for x in rs]),
                    "by_week": weeks})
    return {"weeks": TREND_WEEKS, "min_sales": TREND_MIN_SALES, "cells": out}


REVIEW_NOTE = ("Match performance per player is not recorded yet, so this review covers price, training "
               "progress and value. Per-player match stats will join it once they are stored.")


def transfer_review(conn: Connection, me: UUID) -> dict[str, Any]:
    """How my recent auction signings worked out: price paid, training progress since, what they sold for
    (after the market fee) and what similar players fetch now."""
    buys = conn.execute(text(
        f"select a.id as auction_id, a.current_price_lakh as price, a.updated_at as at, {', '.join('p.' + c for c in PLAYER_COLS.split(', '))} "
        "from auctions a join players p on p.id=a.player_id where a.status='sold' and a.leading_club_id=:c "
        "order by a.updated_at desc limit :n"), {"c": me, "n": REVIEW_ROWS}).all()
    items = []
    for b in buys:
        sale = conn.execute(text(
            "select current_price_lakh as price, updated_at as at from auctions where player_id=:p and "
            "seller_club_id=:c and status='sold' and updated_at > :t order by updated_at limit 1"),
            {"p": b.id, "c": me, "t": b.at}).first()
        until: datetime | None = sale.at if sale else None
        gained = conn.execute(text(
            "select coalesce(sum(skill_after - skill_before), 0) from training_events where club_id=:c and "
            "player_id=:p and created_at >= :t and (cast(:u as timestamptz) is null or created_at <= :u)"),
            {"c": me, "p": b.id, "t": b.at, "u": until}).scalar_one()
        here = b.club_id == me and b.status == "owned"
        status = "in_squad" if here else "sold" if sale else "left"
        proceeds = sale.price - fee_lakh(sale.price) if sale else None
        items.append({
            "player_id": b.id, "name": b.name, "role": b.role, "age": b.age, "rating_now": b.rating,
            "bought_lakh": int(b.price), "bought_at": b.at, "status": status,
            "skill_points_gained": int(gained),
            "sold_lakh": int(sale.price) if sale else None, "sold_at": until,
            "net_lakh": int(proceeds - b.price) if proceeds is not None else None,
            "value_now_lakh": typical_price(conn, b.id)["typical_lakh"] if here else None})
    return {"items": items, "note": REVIEW_NOTE}
