"""Starter roster: server-generated, balanced, private seed, created exactly once with the club.

Uses the frozen V3 generator unchanged (same distribution for every club: no advantaged
cohort, no reroll)."""
import random
import secrets
from typing import Any, cast
from uuid import UUID

from sqlalchemy import Connection, text

from app.domains.squad import overseas
from app.engine.v3 import engine as v3

ATTRS = ("batting", "bowling", "fielding", "pace_handling", "spin_handling", "power", "accuracy",
         "composure")
STARTER_LOCK_DAYS = 28


def generate(club_id: UUID, seed: int) -> list[dict[str, Any]]:
    return cast("list[dict[str, Any]]", v3.squad(str(club_id), seed))  # type: ignore[no-untyped-call]


_FIRST = ["Arjun", "Kabir", "Rohan", "Aman", "Neel", "Dev", "Yash", "Karan", "Nikhil", "Raj", "Varun", "Krish"]
_LAST = ["Mehta", "Desai", "Rao", "Patel", "Shah", "Singh", "Iyer", "Joshi", "Verma", "Roy", "Soni", "Gupta"]


def unique_names(players: list[dict[str, Any]], seed: int) -> list[dict[str, Any]]:
    """Display names only (the engine never reads them): rename repeats within one squad so two
    players are never indistinguishable. Deterministic for a given seed."""
    rng = random.Random(seed)
    taken = {p["name"] for p in players}  # replacements must not collide with any original name
    seen: set[str] = set()
    for p in players:
        name = p["name"]
        if name in seen:
            for _ in range(500):
                cand = f"{rng.choice(_FIRST)} {rng.choice(_LAST)}"
                if cand not in taken and cand not in seen:
                    name = cand
                    break
            taken.add(name)
        seen.add(name)
        p["name"] = name
    return players


def create_starter_roster(conn: Connection, club_id: UUID, country: str | None = None) -> None:
    seed = secrets.randbits(63)
    conn.execute(text("insert into club_secrets (club_id, starter_seed) values (:c,:s)"),
                 {"c": club_id, "s": seed})
    players = unique_names(generate(club_id, seed), seed)
    nat = overseas.starter_nationalities(conn, players, country, seed) if country else {}
    engine_to_db: dict[str, UUID] = {}
    for p in players:
        pid = conn.execute(
            text("insert into players (club_id,name,role,batting,bowling,fielding,pace_handling,"
                 "spin_handling,power,accuracy,composure,form,rating,potential,age,retire_age,"
                 "starter_lock_until,nationality) values (:c,:name,:role,:batting,:bowling,:fielding,"
                 ":pace_handling,:spin_handling,:power,:accuracy,:composure,:form,:rating,"
                 ":potential,:age,:retire_age, now() + make_interval(days => :lock),:nat) returning id"),
            {"c": club_id, "lock": STARTER_LOCK_DAYS, "nat": nat.get(p["id"]),
             **{k: p[k] for k in ("name", "role", "form", "rating", "potential", "age", "retire_age",
                                  *ATTRS)}},
        ).scalar_one()
        engine_to_db[p["id"]] = pid
        conn.execute(text("insert into player_history (player_id,club_id,to_status,reason,to_club_id) "
                          "values (:p,:c,'owned','starter',:c)"), {"p": pid, "c": club_id})
    ov = {p["id"] for p in players if nat.get(p["id"], country) != country} if country else None
    picked = overseas.best_lineup(players, ov)
    xi, bench = picked if picked is not None else v3.default_lineup(players)  # type: ignore[no-untyped-call]
    for kind, ids in (("XI", xi), ("bench", bench)):
        for i, eid in enumerate(ids, start=1):
            conn.execute(text("insert into lineup_members (club_id,player_id,kind,ordinal) "
                              "values (:c,:p,:k,:o)"),
                         {"c": club_id, "p": engine_to_db[eid], "k": kind, "o": i})


def roster_for_engine(conn: Connection, club_id: UUID) -> list[dict[str, Any]]:
    """Owned players in engine shape (used to validate a lineup with the frozen engine)."""
    rows = conn.execute(text("select * from players where club_id=:c and status='owned' "
                             "order by created_at, id"), {"c": club_id}).mappings().all()
    return [{"id": str(r["id"]), "name": r["name"], "role": r["role"], "rating": r["rating"],
             **{a: r[a] for a in ATTRS}} for r in rows]


def set_lineup(conn: Connection, club_id: UUID, xi: list[UUID], bench: list[UUID]) -> None:
    """Validate with the frozen engine rules, then replace the lineup. Caller holds the club lock."""
    from app.core.errors import ApiError, Reason  # local: avoid import cycle at module load
    from app.domains.squad.rules import problems

    roster = roster_for_engine(conn, club_id)
    probs = problems(roster, [str(i) for i in xi], [str(i) for i in bench], overseas.overseas_ids(conn, club_id))
    if probs:  # empty exactly when the frozen engine's valid_xi accepts the selection
        raise ApiError(422, Reason.INVALID, " ".join(probs), details={"problems": probs})
    conn.execute(text("delete from lineup_members where club_id=:c"), {"c": club_id})
    for kind, group in (("XI", xi), ("bench", bench)):
        for i, pid in enumerate(group, start=1):
            conn.execute(text("insert into lineup_members (club_id,player_id,kind,ordinal) "
                              "values (:c,:p,:k,:o)"), {"c": club_id, "p": pid, "k": kind, "o": i})


MIN_ROSTER = 16
MAX_ROSTER = 22


def roster_legal_without(conn: Connection, club_id: UUID, exclude: set[str]) -> bool:
    """True if the owned players left after removing `exclude` still make a legal squad:
    at least 16, and the frozen engine can build a valid XI + 5 bench from them (at most 4 overseas in the XI
    when the club has a country)."""
    rest = [p for p in roster_for_engine(conn, club_id) if p["id"] not in exclude]
    if len(rest) < MIN_ROSTER:
        return False
    return overseas.best_lineup(rest, overseas.overseas_ids(conn, club_id)) is not None


def best_lineup_for(conn: Connection, club_id: UUID) -> tuple[list[str], list[str]]:
    """The engine's best legal XI + bench for the owned squad, respecting the overseas rule when it applies."""
    roster = roster_for_engine(conn, club_id)
    picked = overseas.best_lineup(roster, overseas.overseas_ids(conn, club_id))
    return picked if picked is not None else v3.default_lineup(roster)  # type: ignore[no-untyped-call]
