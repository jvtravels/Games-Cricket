"""Free weekly training. Uses the frozen V3 `train` unchanged; this module only loads/persists state.

Week = UTC week starting Monday 00:00, taken from the DB clock (never the client)."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.domains.players import development
from app.domains.players.starter import ATTRS
from app.engine.v3 import engine as v3

GROWTH_CAP = 4
_WEEK_S = 604800
_MONDAY_OFFSET_S = 259200  # unix epoch is a Thursday; shift so weeks roll on Monday 00:00 UTC


def current_week(conn: Connection) -> int:
    return int(conn.execute(text("select floor((extract(epoch from now()) + :o) / :w)::int"),
                            {"o": _MONDAY_OFFSET_S, "w": _WEEK_S}).scalar_one())


def week_start_epoch(week: int) -> int:
    return week * _WEEK_S - _MONDAY_OFFSET_S


def _load(conn: Connection, club_id: UUID, player_id: UUID) -> dict[str, Any]:
    row = conn.execute(text("select * from players where id=:p and club_id=:c and status='owned' "
                            "for update"), {"p": player_id, "c": club_id}).mappings().one_or_none()
    if row is None:
        raise ApiError(404, Reason.NOT_FOUND, "Player not found in your squad.")
    xp = {r.skill: r.xp for r in conn.execute(
        text("select skill, xp from training_xp where player_id=:p"), {"p": player_id})}
    p: dict[str, Any] = {k: row[k] for k in (*ATTRS, "role", "rating", "potential", "age", "growth")}
    p["xp"] = xp
    p["last_training"] = row["last_training_week"] if row["last_training_week"] is not None else -1
    if row["growth_cycle"] is not None:
        p["cycle"] = row["growth_cycle"]
    return p


def train_player(conn: Connection, club_id: UUID, player_id: UUID, skill: str) -> dict[str, Any]:
    """Caller holds the club lock and runs inside the idempotent transaction."""
    if skill not in ATTRS:
        raise ApiError(422, Reason.INVALID, "Unknown skill.")
    week = current_week(conn)
    p = _load(conn, club_id, player_id)
    if p["last_training"] >= week:
        raise ApiError(409, Reason.ALREADY_TRAINED, "This player has already trained this week.",
                       details={"next_eligible_epoch": week_start_epoch(week + 1)})
    # Explicit no-upgrade reasons do not consume the weekly session (the frozen engine would).
    if p[skill] >= p["potential"]:
        raise ApiError(409, Reason.NO_UPGRADE_POSSIBLE, "This skill is at the player's potential.")
    if p.get("cycle") == week // 4 and p["growth"] >= GROWTH_CAP:
        raise ApiError(409, Reason.NO_UPGRADE_POSSIBLE,
                       "This player has reached the 4-skill growth limit for this 4-week cycle.")
    before = p[skill]
    gained_xp_before = p["xp"].get(skill, 0)
    v3.train(p, skill, week)  # type: ignore[no-untyped-call]
    xp_gained = v3.training_points(p["age"])  # type: ignore[no-untyped-call]
    conn.execute(text(
        "update players set rating=:r, growth=:g, growth_cycle=:cy, last_training_week=:w, "
        "version=version+1, updated_at=now(), " + skill + "=:v where id=:p"),
        {"r": p["rating"], "g": p["growth"], "cy": p["cycle"], "w": week, "v": p[skill],
         "p": player_id})
    conn.execute(text("insert into training_xp (player_id, skill, xp) values (:p,:s,:x) "
                      "on conflict (player_id, skill) do update set xp=excluded.xp"),
                 {"p": player_id, "s": skill, "x": p["xp"][skill]})
    conn.execute(text("insert into training_events (player_id,club_id,week,skill,xp_gained,"
                      "skill_before,skill_after) values (:p,:c,:w,:s,:g,:b,:a)"),
                 {"p": player_id, "c": club_id, "w": week, "s": skill, "g": xp_gained, "b": before,
                  "a": p[skill]})
    return {"player_id": str(player_id), "skill": skill, "skill_before": before,
            "skill_after": p[skill], "xp": p["xp"][skill], "xp_gained": xp_gained,
            "xp_next_threshold": v3.threshold(p[skill]),  # type: ignore[no-untyped-call]
            "rating": p["rating"], "upgraded": p[skill] > before,
            "xp_before": gained_xp_before,
            "next_eligible_epoch": week_start_epoch(week + 1)}


def training_state(conn: Connection, club_id: UUID, player_id: UUID) -> dict[str, Any]:
    week = current_week(conn)
    p = _load(conn, club_id, player_id)
    in_cycle = p.get("cycle") == week // 4
    growth = p["growth"] if in_cycle else 0
    pts = v3.training_points(p["age"])  # type: ignore[no-untyped-call]

    def skill(s: str) -> dict[str, Any]:
        xp, need = p["xp"].get(s, 0), v3.threshold(p[s])  # type: ignore[no-untyped-call]
        at_pot = p[s] >= p["potential"]
        return {"skill": s, "value": p[s], "xp": xp, "xp_threshold": need, "at_potential": at_pot,
                "next_session_upgrade": not at_pot and growth < GROWTH_CAP and xp + pts >= need}

    state: dict[str, Any] = {
        "trained_this_week": p["last_training"] >= week,
        "next_eligible_epoch": week_start_epoch(week + 1),
        "growth_this_cycle": growth,
        "growth_cap": GROWTH_CAP,
        "skills": [skill(s) for s in ATTRS],
        "xp_per_session": pts,
        "potential": p["potential"],
    }
    rec, note = development.recommendation(conn, club_id, p["role"], state)
    del state["potential"]  # used for the suggestion only; the profile already shows it
    state["recommendation"], state["recommendation_note"] = rec, note
    state["history"] = development.history(conn, club_id, player_id)
    return state
