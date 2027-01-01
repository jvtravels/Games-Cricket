"""Pitch and match conditions.

The server assigns each fixture's pitch once, before kick-off (flag `pitch_reports`, default off), and stores it on
the fixture. Both managers, and anyone allowed to see the season, read the same stored value, so neither side can
know the pitch earlier than the other. The pitch is chosen with no connection to the match seed, so publishing it
early reveals nothing about any future ball.

Balance: each new pitch is the one both clubs have had least across all their competitions (ties broken by the
overall count, then at random), so every club gets a similar mix of pace, spin and balanced pitches.

Simulation: the engines already play differently on each pitch (spinners take wickets more often on spin pitches,
fast bowlers on pace pitches, automatic captaincy leans on a spinner on a spin pitch). `apply_pitch` sets the
assigned pitch on a freshly created match. Golden tests pin that this plays ball-for-ball identically to the same
engine drawing that pitch itself, for every engine version, so no weight, stream or rule changes.
"""
from __future__ import annotations

import random
import secrets
from collections import Counter
from types import ModuleType
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, Engine, text

from app.db import run_in_transaction
from app.workers import sweep

PITCHES: tuple[str, ...] = ("balanced", "pace", "spin")
_SYS = secrets.SystemRandom()

RULES: dict[str, Any] = {
    "pitches": [
        {"key": "balanced", "name": "Balanced pitch",
         "summary": "Supports a balanced mix of batting and bowling.",
         "effects": ["No type of bowler gets an edge.", "The stronger batting and bowling ratings decide it."],
         "recommended_variant": "balanced"},
        {"key": "pace", "name": "Pace-friendly pitch",
         "summary": "Rewards good fast bowling.",
         "effects": ["Fast bowlers take wickets more often.",
                     "An extra specialist fast bowler in the XI makes the most of it."],
         "recommended_variant": "pace"},
        {"key": "spin", "name": "Spin-friendly pitch",
         "summary": "Gives good spin bowlers more chances.",
         "effects": ["Spinners take wickets more often.",
                     "Automatic captaincy is more likely to bowl a spinner.",
                     "An extra specialist spinner in the XI makes the most of it."],
         "recommended_variant": "spin"},
    ],
    "toss": [
        "The server tosses the coin once, at kick-off. It is never re-tossed.",
        "Both managers see the toss winner and the pitch at the same moment.",
        ("In a live match the toss winner has 15 seconds to choose to bat or field. The opponent sees that choice "
         "when play starts."),
        ("With no choice, and in every automatic match, the winner bats first on a spin pitch and fields first on a "
         "pace or balanced pitch."),
    ],
    "surface_note": "Each pitch also plays a little easier or harder for batting on the day. Neither side knows "
                    "that part until play starts.",
    "assignment_note": "Pitches are set before kick-off and spread evenly, so across all your competitions you "
                       "get a similar number of pace, spin and balanced pitches.",
}


def enabled(conn: Connection) -> bool:
    return bool(conn.execute(text("select coalesce((select enabled from feature_flags "
                                  "where name='pitch_reports'), false)")).scalar_one())


def rules(conn: Connection) -> dict[str, Any]:
    return {**RULES, "assigned_before_kickoff": enabled(conn)}


def apply_pitch(eng: ModuleType, s: dict[str, Any], pitch: str | None) -> None:
    """Set an assigned pitch on a just-created match (before any ball). The automatic toss preference follows the
    pitch exactly as the engine's own rule does; starting an innings draws no random number."""
    if pitch is None or pitch == s["pitch"]:
        return
    if pitch not in PITCHES:
        raise ValueError(f"unknown pitch {pitch!r}")
    s["pitch"] = pitch
    first = s["toss"] if pitch == "spin" else 1 - s["toss"]
    if first != s["first"]:
        s["first"], s["innings"] = first, []
        eng.start_innings(s, first)


def choose_pitch(home: Counter[str], away: Counter[str], total: Counter[str], rng: random.Random | None = None) -> str:
    """The pitch both clubs have had least; then the one least used overall; then at random."""
    key = {p: (home[p] + away[p], total[p]) for p in PITCHES}
    best = min(key.values())
    return (rng or _SYS).choice([p for p in PITCHES if key[p] == best])


def _counts(conn: Connection, club: UUID) -> Counter[str]:
    return Counter({r.pitch: r.n for r in conn.execute(text(
        "select pitch, count(*) n from fixtures where pitch is not null and (home_club_id=:c or away_club_id=:c) "
        "group by pitch"), {"c": club})})


def assign_pitch(conn: Connection, fixture_id: UUID, home: UUID, away: UUID) -> str | None:
    """Assign once; never overwrites (the column is also immutable in the database). Returns the stored pitch."""
    if not enabled(conn):
        return conn.execute(text("select pitch from fixtures where id=:f"), {"f": fixture_id}).scalar()
    total = Counter({r.pitch: r.n for r in conn.execute(text(
        "select pitch, count(*) n from fixtures where pitch is not null "
        "and scheduled_at > now() - interval '30 days' group by pitch"))})
    p = choose_pitch(_counts(conn, home), _counts(conn, away), total)
    conn.execute(text("update fixtures set pitch=:p where id=:f and pitch is null"), {"p": p, "f": fixture_id})
    return conn.execute(text("select pitch from fixtures where id=:f"), {"f": fixture_id}).scalar()


def assign_pending(engine: Engine, limit: int = 200) -> int:
    """Worker sweep: publish pitches for upcoming fixtures that have none (e.g. scheduled before the flag was
    turned on). Fixtures already played or live keep whatever the engine drew; nothing is published afterwards."""
    rows = run_in_transaction(engine, lambda c: [] if not enabled(c) else c.execute(text(
        "select id, home_club_id h, away_club_id a from fixtures where status='scheduled' and pitch is null "
        "order by scheduled_at, id limit :n"), {"n": limit}).all())
    done = 0
    for r in rows:
        if sweep.item("fixture.pitch", r.id, lambda r=r: run_in_transaction(  # type: ignore[misc]
                engine, lambda c: assign_pitch(c, r.id, r.h, r.a))):
            done += 1
    return done
