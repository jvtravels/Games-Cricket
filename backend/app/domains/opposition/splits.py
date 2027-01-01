"""Team splits by phase and bowling kind, captured from a completed match's ball events.

`record(conn, f, s)` runs inside record_result's transaction, after the result is final, and is exactly-once:
rows are keyed by (fixture, batting club, phase, kind) and inserted with `on conflict do nothing`.
Only the first innings of each side counts (a super over is not a phase of the match). Nothing here reads a
seed, a line-up or a plan, and nothing changes how a match is played."""

from typing import Any

from sqlalchemy import Connection, text

from app.domains.match.policy import phase_of
from app.engine.v7.engine import PACE_TYPES, SPIN_TYPES

EXTRAS = ("wide", "no-ball")


def _kind(style: str | None) -> str:
    return "pace" if style in PACE_TYPES else "spin" if style in SPIN_TYPES else "unknown"


def tally(s: dict[str, Any], kinds: dict[str, str]) -> dict[tuple[int, str, str], dict[str, int]]:
    """{(batting side, phase, bowling kind): balls, runs, wickets, boundaries, dots}. Pure function of the state.

    Runs and wickets per delivery are differences of the innings totals the engine stamps on every delivery,
    so extras count against the bowling phase they happened in, as on a scorecard."""
    main: dict[int, int] = {}  # 1-based innings index -> batting side, first innings per side only
    for n, inn in enumerate(s.get("innings") or [], 1):
        if inn["bat"] not in main.values():
            main[n] = inn["bat"]
    prev: dict[int, tuple[int, int]] = {}
    out: dict[tuple[int, str, str], dict[str, int]] = {}
    for e in s.get("events") or []:
        if e.get("type") != "delivery" or e.get("innings") not in main:
            continue
        r0, w0 = prev.get(e["innings"], (0, 0))
        runs, wkts = e["runs"] - r0, e["wickets"] - w0
        prev[e["innings"]] = (e["runs"], e["wickets"])
        legal = e["outcome"] not in EXTRAS
        over = (e["ball"] - 1) // 6 if legal else e["ball"] // 6
        key = (
            main[e["innings"]],
            phase_of(min(max(over, 0), 19)),
            kinds.get(str(e["bowler"]), "unknown"),
        )
        row = out.setdefault(key, {"balls": 0, "runs": 0, "wickets": 0, "boundaries": 0, "dots": 0})
        row["balls"] += 1 if legal else 0
        row["runs"] += runs
        row["wickets"] += wkts
        row["boundaries"] += 1 if e["outcome"] in (4, 6) else 0
        row["dots"] += 1 if legal and runs == 0 else 0
    return out


def record(conn: Connection, f: Any, s: dict[str, Any]) -> None:
    # Exactly once per fixture: the caller holds the fixture row lock, and a fixture that already has splits is
    # never touched again, even by a replay whose events differ.
    if conn.execute(
        text("select 1 from match_phase_splits where fixture_id=:f limit 1"), {"f": f["id"]}
    ).first():
        return
    bowlers = sorted(
        {str(e["bowler"]) for e in s.get("events") or [] if e.get("type") == "delivery"}
    )
    kinds = {
        str(r.id): _kind(r.bowl_style)
        for r in conn.execute(
            text("select id, bowl_style from players where id = any(cast(:ids as uuid[]))"),
            {"ids": bowlers},
        )
    }
    clubs = (f["home_club_id"], f["away_club_id"])
    for (side, phase, kind), r in sorted(tally(s, kinds).items()):
        conn.execute(
            text(
                "insert into match_phase_splits (fixture_id, club_id, opponent_club_id, season_id, phase, vs_kind, "
                "balls, runs, wickets, boundaries, dots) values (:f,:c,:o,:s,:ph,:k,:b,:r,:w,:bd,:d) "
                "on conflict do nothing"
            ),
            {
                "f": f["id"],
                "c": clubs[side],
                "o": clubs[1 - side],
                "s": f["season_id"],
                "ph": phase,
                "k": kind,
                "b": r["balls"],
                "r": r["runs"],
                "w": r["wickets"],
                "bd": r["boundaries"],
                "d": r["dots"],
            },
        )
