"""Captaincy (engine v4 candidate), a thin wrapper around the frozen V3 engine.

V3 is never edited. The captain's leadership shifts the composure of every XI player by a small, bounded amount
on the match snapshot before play, so no random number is added or reordered. A team with no captain is returned
unchanged, which keeps every V3 golden hash valid. Composure only matters under pressure in V3 (a stress term), so
the nudge is quiet in easy matches and visible in tight chases. Leadership uses the captain's existing composure:
there is no invented attribute and no real-player data."""
import copy
from typing import Any

MAX_NUDGE = 6      # composure points, either direction
PER_POINT = 0.5    # composure points above or below 70 turned into a nudge


def apply_captaincy(team: dict[str, Any], captain_id: str | None, vice_id: str | None) -> dict[str, Any]:
    """Return the team snapshot with the leader's nudge applied. The vice-captain leads only when the captain is
    not in the XI; the two never stack."""
    xi = set(team.get("xi") or [])
    leader = next((x for x in (captain_id, vice_id) if x is not None and x in xi), None)
    if leader is None:
        return team
    out = copy.deepcopy(team)
    lead = next(p for p in out["players"] if p["id"] == leader)
    nudge = max(-MAX_NUDGE, min(MAX_NUDGE, round((lead["composure"] - 70) * PER_POINT)))
    for p in out["players"]:
        if p["id"] in xi:
            p["composure"] = max(0, min(99, p["composure"] + nudge))
    return out
