"""Squad analysis: capacity, role balance, strength, structural weaknesses and bench cover for each starter.
Read-only. Every claim is about something the match engine actually reads:

- the XI needs a wicketkeeper and 5 bowling options (fast bowler, spinner or all-rounder);
- spinners are more dangerous on spin pitches and fast bowlers on pace pitches.

Founder decision 2027-01-01 ("make the game competitive, not easy"): the analysis describes the squad and never
picks the XI for the manager. There is no recommended XI, no pitch variant, no "better player left out" and no
form-based selection advice. Selection is the manager's skill.
"""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.domains.players.starter import ATTRS, MAX_ROSTER, MIN_ROSTER
from app.domains.squad import overseas, rules

TEMPLATE = {"Opener": 2, "Anchor": 1, "Middle order": 1, "Finisher": 0, "Wicketkeeper": 1, "All-rounder": 2,
            "Fast bowler": 2, "Spinner": 2}  # the engine's default_lineup shape


def squad(conn: Connection, club: UUID) -> list[dict[str, Any]]:
    rows = conn.execute(text(
        "select p.id, p.name, p.role, p.age, p.rating, p.potential, " + ", ".join(f"p.{a}" for a in ATTRS) +
        ", (not p.nontradable and (p.starter_lock_until is null or p.starter_lock_until <= now())) tradable, "
        "l.kind slot, l.ordinal from players p left join lineup_members l on l.player_id=p.id and l.club_id=p.club_id "
        "where p.club_id=:c and p.status='owned' order by p.rating desc, p.id"), {"c": club}).mappings().all()
    return [{**dict(r), "id": str(r["id"])} for r in rows]


def saved_lineup(players: list[dict[str, Any]]) -> tuple[list[str], list[str]]:
    xi = sorted((p for p in players if p["slot"] == "XI"), key=lambda p: p["ordinal"])
    bench = sorted((p for p in players if p["slot"] == "bench"), key=lambda p: p["ordinal"])
    return [p["id"] for p in xi], [p["id"] for p in bench]


def _brief(p: dict[str, Any]) -> dict[str, Any]:
    return {"id": p["id"], "name": p["name"], "role": p["role"], "rating": p["rating"]}


def bench_cover(players: list[dict[str, Any]], xi: list[str]) -> list[dict[str, Any]]:
    """For each starter: the best player outside the XI who could replace them (same role first, else same
    kind of player), and the rating drop."""
    ids = set(xi)
    byid = {p["id"]: p for p in players}
    rest = sorted((p for p in players if p["id"] not in ids), key=lambda p: (-p["rating"], p["id"]))
    out = []
    for pid in xi:
        s = byid.get(pid)
        if s is None:
            continue
        same = next((p for p in rest if p["role"] == s["role"]), None)
        alt = same or next((p for p in rest if rules.group(p["role"]) == rules.group(s["role"])), None)
        out.append({"starter": _brief(s), "replacement": _brief(alt) if alt else None,
                    "cover": "same_role" if same else ("same_kind" if alt else "none"),
                    "drop": (s["rating"] - alt["rating"]) if alt else None})
    return out


def _weaknesses(players: list[dict[str, Any]], counts: dict[str, int], probs: list[str],
                ov: dict[str, Any] | None = None) -> list[dict[str, str]]:
    w: list[dict[str, str]] = []
    if ov is not None and ov["squad"] > ov["squad_cap"]:
        w.append({"code": "overseas_over_cap", "severity": "high",
                  "message": f"You have {ov['squad']} overseas players; squads can have {ov['squad_cap']}. You can't "
                             "sign another overseas player until you sell or release some."})
    n = len(players)
    if probs:
        w.append({"code": "lineup_invalid", "severity": "high",
                  "message": f"Your saved line-up can't be used: {probs[0]} The best legal XI plays "
                             "automatically until you fix it."})
    keepers = counts["Wicketkeeper"]
    if keepers == 0:
        w.append({"code": "no_keeper", "severity": "high",
                  "message": "No wicketkeeper. You can't field a legal XI until you sign one."})
    elif keepers == 1:
        w.append({"code": "one_keeper", "severity": "high",
                  "message": "Only one wicketkeeper. Without a backup you can't sell them, and you have no "
                             "cover in the XI."})
    bowling = sum(counts[r] for r in rules.BOWLING_ROLES)
    if bowling < 7:
        w.append({"code": "thin_bowling", "severity": "medium" if bowling >= 6 else "high",
                  "message": f"{bowling} bowling options in the squad. Every XI needs 5, so there is little "
                             "cover for form or an Impact Player swap."})
    if counts["Spinner"] == 0:
        w.append({"code": "no_spinner", "severity": "medium",
                  "message": "No specialist spinner. Spinners are more dangerous on spin pitches, which you "
                             "only learn at kick-off."})
    if counts["Fast bowler"] == 0:
        w.append({"code": "no_fast", "severity": "medium",
                  "message": "No specialist fast bowler. Fast bowlers are more dangerous on pace pitches."})
    if sum(counts[r] for r in rules.BATTERS) < 5:
        w.append({"code": "thin_batting", "severity": "medium",
                  "message": "Fewer than 5 specialist batters. Your lower order will bat more often."})
    if n <= MIN_ROSTER:
        w.append({"code": "at_minimum", "severity": "low",
                  "message": f"You have the minimum {MIN_ROSTER} players, so you can't sell or release anyone "
                             "until you sign another."})
    elif n >= MAX_ROSTER:
        w.append({"code": "at_maximum", "severity": "low",
                  "message": f"Your squad is full ({MAX_ROSTER}). Sell or release a player before bidding."})
    return w


def analysis(conn: Connection, club: UUID) -> dict[str, Any]:
    players = squad(conn, club)
    xi, bench = saved_lineup(players)
    ov_ids = overseas.overseas_ids(conn, club)
    probs = rules.problems(players, xi, bench, ov_ids)
    ov = None
    if ov_ids is not None:
        ov = {"country": overseas.club_country(conn, club), "policy": overseas.POLICY.version,
              "xi": overseas.count_in(xi, ov_ids), "squad": len(ov_ids), "xi_cap": overseas.POLICY.xi_cap,
              "squad_cap": overseas.POLICY.squad_cap, "ids": sorted(ov_ids)}
    counts = {r: 0 for r in rules.ROLE_ORDER}
    in_xi = {r: 0 for r in rules.ROLE_ORDER}
    for p in players:
        counts[p["role"]] = counts.get(p["role"], 0) + 1
        if p["slot"] == "XI":
            in_xi[p["role"]] = in_xi.get(p["role"], 0) + 1
    byid = {p["id"]: p for p in players}
    sel = [byid[i] for i in xi if i in byid]
    top_bowl = sorted((p["bowling"] for p in sel if p["role"] in rules.BOWLING_ROLES), reverse=True)[:5]

    def avg(v: list[int]) -> int | None:
        return round(sum(v) / len(v)) if v else None
    return {
        "capacity": {"count": len(players), "min": MIN_ROSTER, "max": MAX_ROSTER,
                     "can_sell": len(players) > MIN_ROSTER, "can_buy": len(players) < MAX_ROSTER},
        "roles": [{"role": r, "group": rules.group(r), "count": counts[r], "in_xi": in_xi[r],
                   "typical_in_xi": TEMPLATE[r]} for r in rules.ROLE_ORDER],
        "groups": {g.replace("-", "_"): sum(counts[r] for r in rules.ROLE_ORDER if rules.group(r) == g)
                   for g in ("batting", "keeping", "all-rounder", "bowling")},
        "strength": {"squad_rating": avg([p["rating"] for p in players]),
                     "xi_rating": avg([p["rating"] for p in sel]),
                     "batting": avg([p["batting"] for p in sel[:7]]),
                     "bowling": avg(top_bowl),
                     "fielding": avg([p["fielding"] for p in sel])},
        "lineup_valid": not probs,
        "problems": probs,
        "weaknesses": _weaknesses(players, counts, probs, ov),
        "bench": bench_cover(players, xi),
        "overseas": ov,
    }
