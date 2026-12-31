"""Club tactics: captain, vice-captain and default match plans.

Plans (bat/bowl) feed the frozen V3 engine through each team's `plan`. The captain/vice-captain
choice is stored and validated now, but it has NO effect on simulation until a new engine version
ships (V3 has no captain concept and is frozen); the app must not promise a gameplay bonus yet."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason

PLANS = ("safe", "balanced", "attack", "adaptive")
IMPACT = ("manual", "auto")


def get_tactics(conn: Connection, club: UUID) -> dict[str, Any]:
    r = conn.execute(text("select * from club_tactics where club_id=:c"), {"c": club}).mappings().one_or_none()
    if r is None:
        return {"captain_id": None, "vice_id": None, "bat_plan": "adaptive", "bowl_plan": "adaptive",
                "impact_plan": "manual", "version": 0, "captain_effect": False}
    return {"captain_id": r["captain_id"], "vice_id": r["vice_id"], "bat_plan": r["bat_plan"],
            "bowl_plan": r["bowl_plan"], "impact_plan": r["impact_plan"], "version": r["version"],
            "captain_effect": False}


def put_tactics(conn: Connection, club: UUID, *, expected_version: int, captain_id: UUID | None,
                vice_id: UUID | None, bat_plan: str, bowl_plan: str, impact_plan: str) -> dict[str, Any]:
    if bat_plan not in PLANS or bowl_plan not in PLANS or impact_plan not in IMPACT:
        raise ApiError(422, Reason.INVALID, "Unknown plan.")
    if captain_id is not None and captain_id == vice_id:
        raise ApiError(422, Reason.INVALID, "Captain and vice-captain must be different players.")
    xi = {r.player_id for r in conn.execute(text(
        "select player_id from lineup_members where club_id=:c and kind='XI'"), {"c": club})}
    for pid in (captain_id, vice_id):
        if pid is not None and pid not in xi:
            raise ApiError(422, Reason.INVALID, "Captain and vice-captain must be in your XI.")
    cur = conn.execute(text("select version from club_tactics where club_id=:c for update"),
                       {"c": club}).scalar_one_or_none()
    if (cur or 0) != expected_version:
        raise ApiError(409, Reason.STALE_VERSION, "Your tactics changed. Reload and try again.",
                       details={"version": cur or 0})
    conn.execute(text(
        "insert into club_tactics (club_id,captain_id,vice_id,bat_plan,bowl_plan,impact_plan) "
        "values (:c,:cap,:v,:b,:w,:i) on conflict (club_id) do update set captain_id=:cap, vice_id=:v, "
        "bat_plan=:b, bowl_plan=:w, impact_plan=:i, version=club_tactics.version+1, updated_at=now()"),
        {"c": club, "cap": captain_id, "v": vice_id, "b": bat_plan, "w": bowl_plan, "i": impact_plan})
    return get_tactics(conn, club)


def plan_for_engine(conn: Connection, club: UUID) -> dict[str, str]:
    r = conn.execute(text("select bat_plan, bowl_plan from club_tactics where club_id=:c"),
                     {"c": club}).one_or_none()
    return {"bat": r.bat_plan, "bowl": r.bowl_plan} if r else {}
