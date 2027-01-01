"""Opposition analysis (spec section 12): what any manager may learn about another club before playing them.

Privacy is the point of this module. It reads ONLY:
- public identity of the club (via clubs.public.public_profile: record, recent results, head-to-head);
- each owned player's public identity: name, role, age, rating and bowling type (shown on every profile);
- completed-match facts: player_match_stats (scorecards) and match_phase_splits (migration 0046).

It NEVER reads the club's selected XI, bench, batting order, line-up presets, league line-ups, captain or keeper
choice, bat/bowl plans or phase plans, match commands, tosses, seeds or any player's skills, potential or
specialisations. Squad lists are ordered by rating then id, never by line-up order, so the order cannot leak a
selection either. There is no "likely XI". Everything is history: no future outcome is simulated.

Recommendations are deterministic rules (policy `opp-advice-v1`) over the same public evidence, each with the
evidence it used and a minimum sample."""

from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.domains.clubs.public import public_profile
from app.domains.players.profile import BOWL_LABEL
from app.domains.squad.rules import BATTERS, ROLE_ORDER
from app.engine.v7.engine import PACE_TYPES, SPIN_TYPES

ADVICE_POLICY = "opp-advice-v1"
WINDOW = 10  # most recent completed matches with phase data
MIN_MATCHES = 3  # below this, no evidence-based recommendation is made
MIN_BALLS = 60  # a split needs at least ten overs before it is compared
EARLY_WICKETS = 3  # "early collapse": three or more wickets in the powerplay
KEY = 3  # key batters / bowlers shown
STRONG = 60  # rating counted as a genuine option for depth and variety
PHASE_LABEL = {
    "powerplay": "Powerplay (overs 1-6)",
    "middle": "Middle overs (7-15)",
    "death": "Death overs (16-20)",
}


def _rate(runs: int, balls: int) -> float | None:
    return round(6 * runs / balls, 2) if balls else None


def _split(rows: list[Any], **match: str) -> dict[str, Any]:
    sel = [r for r in rows if all(r[k] == v for k, v in match.items())]
    runs, balls, wkts = (
        sum(r["runs"] for r in sel),
        sum(r["balls"] for r in sel),
        sum(r["wickets"] for r in sel),
    )
    return {
        "balls": balls,
        "runs": runs,
        "wickets": wkts,
        "boundaries": sum(r["boundaries"] for r in sel),
        "dots": sum(r["dots"] for r in sel),
        "run_rate": _rate(runs, balls),
        "balls_per_wicket": round(balls / wkts, 1) if wkts else None,
    }


def _squad(conn: Connection, club: UUID) -> list[dict[str, Any]]:
    rows = (
        conn.execute(
            text(
                "select id, name, role, age, rating, bowl_style from players where club_id=:c and status='owned' "
                "order by rating desc, id"
            ),
            {"c": club},
        )
        .mappings()
        .all()
    )
    return [dict(r) for r in rows]


def _overview(squad: list[dict[str, Any]]) -> dict[str, Any]:
    n = len(squad)
    roles = [{"role": r, "count": sum(1 for p in squad if p["role"] == r)} for r in ROLE_ORDER]
    best = [p["rating"] for p in squad[:5]]
    return {
        "squad_size": n,
        "average_rating": round(sum(p["rating"] for p in squad) / n) if n else None,
        "top_five_rating": round(sum(best) / len(best)) if best else None,
        "roles": [r for r in roles if r["count"]],
    }


def _key_players(
    conn: Connection, club: UUID, squad: list[dict[str, Any]]
) -> tuple[list[Any], list[Any]]:
    """Current players ranked on what they did for this club in completed matches; rating breaks ties and fills
    in when there is no history. Appearances are public scorecard facts, never a forecast of selection."""
    ids = [str(p["id"]) for p in squad]
    stats = {
        str(r["player_id"]): r
        for r in conn.execute(
            text(
                "select player_id, count(*) matches, count(*) filter (where batted) innings, sum(runs) runs, "
                "sum(balls) balls, count(*) filter (where out) outs, sum(bowl_balls) bowl_balls, "
                "sum(bowl_runs) bowl_runs, sum(wickets) wickets from player_match_stats "
                "where club_id=:c and player_id = any(cast(:ids as uuid[])) group by player_id"
            ),
            {"c": club, "ids": ids},
        ).mappings()
    }

    def line(p: dict[str, Any]) -> dict[str, Any]:
        s: Any = stats.get(str(p["id"])) or {}
        runs, balls, outs = s.get("runs") or 0, s.get("balls") or 0, s.get("outs") or 0
        bb, br, w = s.get("bowl_balls") or 0, s.get("bowl_runs") or 0, s.get("wickets") or 0
        return {
            "id": p["id"],
            "name": p["name"],
            "role": p["role"],
            "age": p["age"],
            "rating": p["rating"],
            "bowling_style": BOWL_LABEL.get(p["bowl_style"] or ""),
            "matches": s.get("matches") or 0,
            "innings": s.get("innings") or 0,
            "runs": runs,
            "strike_rate": round(100 * runs / balls, 1) if balls else None,
            "average": round(runs / outs, 1) if outs else None,
            "wickets": w,
            "economy": _rate(br, bb),
            "bowl_balls": bb,
        }

    lines = [line(p) for p in squad]
    bat = sorted(
        (
            x
            for x in lines
            if x["innings"] or x["role"] in BATTERS + ("Wicketkeeper", "All-rounder")
        ),
        key=lambda x: (-x["runs"], -x["rating"], str(x["id"])),
    )[:KEY]
    bowl = sorted(
        (
            x
            for x in lines
            if x["bowl_balls"] or x["role"] in ("Fast bowler", "Spinner", "All-rounder")
        ),
        key=lambda x: (
            -x["wickets"],
            x["economy"] if x["economy"] is not None else 99,
            -x["rating"],
            str(x["id"]),
        ),
    )[:KEY]
    for x in bat + bowl:
        x["basis"] = "matches" if x["matches"] else "rating"
    return bat, bowl


def _variety(squad: list[dict[str, Any]]) -> dict[str, Any]:
    bowlers = [p for p in squad if p["role"] in ("Fast bowler", "Spinner", "All-rounder")]
    styles: dict[str, int] = {}
    for p in bowlers:
        if p["bowl_style"]:
            styles[BOWL_LABEL[p["bowl_style"]]] = styles.get(BOWL_LABEL[p["bowl_style"]], 0) + 1
    return {
        "pace": sum(1 for p in bowlers if p["bowl_style"] in PACE_TYPES),
        "spin": sum(1 for p in bowlers if p["bowl_style"] in SPIN_TYPES),
        "specialists": sum(1 for p in bowlers if p["role"] != "All-rounder"),
        "all_rounders": sum(1 for p in bowlers if p["role"] == "All-rounder"),
        "strong_options": sum(1 for p in bowlers if p["rating"] >= STRONG),
        "styles": [
            {"style": k, "count": v}
            for k, v in sorted(styles.items(), key=lambda kv: (-kv[1], kv[0]))
        ],
    }


def _depth(squad: list[dict[str, Any]], innings: list[Any]) -> dict[str, Any]:
    bats = [p for p in squad if p["role"] in BATTERS + ("Wicketkeeper", "All-rounder")]
    early = [i for i in innings if i["pp_wickets"] >= EARLY_WICKETS]
    return {
        "batting_options": len(bats),
        "strong_batting_options": sum(1 for p in bats if p["rating"] >= STRONG),
        "innings": len(innings),
        "average_total": round(sum(i["total"] for i in innings) / len(innings))
        if innings
        else None,
        "early_collapses": len(early),
        "average_after_collapse": round(sum(i["total"] for i in early) / len(early))
        if early
        else None,
        "early_wickets": EARLY_WICKETS,
    }


def _advice(
    bat: dict[str, Any],
    bowl: dict[str, Any],
    vs: dict[str, Any],
    depth: dict[str, Any],
    variety: dict[str, Any],
    key_bat: list[Any],
    matches: int,
) -> list[dict[str, str]]:
    out: list[dict[str, str]] = []
    if matches < MIN_MATCHES:
        out.append(
            {
                "code": "thin_evidence",
                "text": f"Only {matches} of their matches have phase data so far. "
                "Treat the numbers below as early signs, not patterns.",
                "evidence": f"{matches} matches",
            }
        )
    else:
        p, s = vs["pace"], vs["spin"]
        if p["balls"] >= MIN_BALLS and s["balls"] >= MIN_BALLS:
            gap = (p["run_rate"] or 0) - (s["run_rate"] or 0)
            if abs(gap) >= 1:
                slow, fast = ("spin", "pace") if gap > 0 else ("pace", "spin")
                out.append(
                    {
                        "code": f"bowl_{slow}",
                        "text": f"They score slower against {slow}. "
                        f"Give your {slow} bowlers more of the overs.",
                        "evidence": f"{vs[slow]['run_rate']} an over against {slow}, "
                        f"{vs[fast]['run_rate']} against {fast}",
                    }
                )
        phases = [
            (ph, bowl[ph])
            for ph in ("powerplay", "middle", "death")
            if bowl[ph]["balls"] >= MIN_BALLS
        ]
        if len(phases) >= 2:
            ph, worst = max(phases, key=lambda t: t[1]["run_rate"] or 0)
            tip = {
                "powerplay": "Attack early while the field is up.",
                "middle": "Keep wickets in hand and push hard through the middle overs.",
                "death": "Keep wickets in hand for a late push.",
            }[ph]
            out.append(
                {
                    "code": f"target_{ph}",
                    "text": f"Their bowling is most expensive in the {ph} overs. {tip}",
                    "evidence": f"{worst['run_rate']} an over conceded in the {ph} overs",
                }
            )
        if depth["innings"] >= MIN_MATCHES and 2 * depth["early_collapses"] >= depth["innings"]:
            out.append(
                {
                    "code": "attack_top_order",
                    "text": "Their top order has been rushed before. Open with "
                    "your most attacking bowlers.",
                    "evidence": f"{depth['early_collapses']} of "
                    f"{depth['innings']} innings lost {EARLY_WICKETS}+ wickets in the powerplay",
                }
            )
        team_runs = sum(bat[ph]["runs"] for ph in bat)
        if (
            key_bat
            and key_bat[0]["matches"]
            and team_runs
            and 100 * key_bat[0]["runs"] >= 35 * team_runs
        ):
            out.append(
                {
                    "code": "key_batter",
                    "text": f"Much of their scoring runs through {key_bat[0]['name']}. "
                    "An early wicket there changes their innings.",
                    "evidence": f"{key_bat[0]['runs']} runs for the club",
                }
            )
    if variety["spin"] == 0:
        out.append(
            {
                "code": "no_spin",
                "text": "They have no spin bowlers in the squad. Batters strong against pace "
                "are worth backing.",
                "evidence": "0 spin bowlers",
            }
        )
    elif variety["pace"] == 0:
        out.append(
            {
                "code": "no_pace",
                "text": "They have no pace bowlers in the squad. Batters strong against spin "
                "are worth backing.",
                "evidence": "0 pace bowlers",
            }
        )
    return out


def report(conn: Connection, me: UUID, club_id: UUID) -> dict[str, Any]:
    pub = public_profile(conn, me, club_id)  # 404 for unknown, platform and closed clubs
    squad = _squad(conn, club_id)
    fixtures = [
        r.fixture_id
        for r in conn.execute(
            text(
                "select fixture_id from match_phase_splits where club_id=:c or opponent_club_id=:c "
                "group by fixture_id order by max(played_at) desc, fixture_id limit :n"
            ),
            {"c": club_id, "n": WINDOW},
        )
    ]
    rows = [
        dict(r)
        for r in conn.execute(
            text(
                "select club_id, phase, vs_kind, balls, runs, wickets, boundaries, dots, fixture_id from match_phase_splits "
                "where fixture_id = any(cast(:f as uuid[])) and (club_id=:c or opponent_club_id=:c)"
            ),
            {"f": [str(f) for f in fixtures], "c": club_id},
        ).mappings()
    ]
    batting = [r for r in rows if r["club_id"] == club_id]
    bowling = [r for r in rows if r["club_id"] != club_id]
    bat = {ph: _split(batting, phase=ph) for ph in ("powerplay", "middle", "death")}
    bowl = {ph: _split(bowling, phase=ph) for ph in ("powerplay", "middle", "death")}
    vs = {k: _split(batting, vs_kind=k) for k in ("pace", "spin")}
    innings = []
    for f in {r["fixture_id"] for r in batting}:
        mine = [r for r in batting if r["fixture_id"] == f]
        innings.append(
            {
                "total": sum(r["runs"] for r in mine),
                "pp_wickets": sum(r["wickets"] for r in mine if r["phase"] == "powerplay"),
            }
        )
    key_bat, key_bowl = _key_players(conn, club_id, squad)
    variety = _variety(squad)
    depth = _depth(squad, innings)
    return {
        "club": {
            "id": pub["id"],
            "name": pub["name"],
            "city": pub["city"],
            "badge": pub["badge"],
            "is_me": pub["is_me"],
        },
        "record": pub["record"],
        "overview": _overview(squad),
        "key_batters": key_bat,
        "key_bowlers": key_bowl,
        "batting_depth": depth,
        "bowling_variety": variety,
        "phases": [
            {"phase": ph, "label": PHASE_LABEL[ph], "batting": bat[ph], "bowling": bowl[ph]}
            for ph in ("powerplay", "middle", "death")
        ],
        "vs_pace": vs["pace"],
        "vs_spin": vs["spin"],
        "recent": pub["recent"],
        "head_to_head": pub["head_to_head"],
        "recommendations": _advice(bat, bowl, vs, depth, variety, key_bat, len(fixtures)),
        "sample": {"matches": len(fixtures), "window": WINDOW, "advice_policy": ADVICE_POLICY},
    }
