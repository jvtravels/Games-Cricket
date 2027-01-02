"""Skill history (spec section 10) and the ageing audit trail. There is no training suggestion: founder decision
2027-01-01 ("make the game competitive, not easy") removed it, so what to train is the manager's call."""
from collections.abc import Mapping
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.domains.players.starter import ATTRS


def history(conn: Connection, club_id: UUID, player_id: UUID, limit: int = 30) -> list[dict[str, Any]]:
    """Skill changes while the player was at this club, newest first. Another club's sessions stay private."""
    rows = conn.execute(text(
        "select * from ("
        " select 'training' as source, skill, skill_before, skill_after, xp_gained, created_at, id"
        " from training_events where player_id=:p and club_id=:c"
        " union all"
        " select source, skill, skill_before, skill_after, null, created_at, id"
        " from player_attribute_changes where player_id=:p and club_id=:c"
        ") h order by created_at desc, id desc limit :n"), {"p": player_id, "c": club_id, "n": limit}).all()
    return [{"source": r.source, "skill": r.skill, "before": r.skill_before, "after": r.skill_after,
             "xp_gained": r.xp_gained, "at": int(r.created_at.timestamp())} for r in rows]


def record_ageing(conn: Connection, player_id: UUID, club_id: UUID | None, before: Mapping[str, Any],
                  after: Mapping[str, Any]) -> None:
    """One row per skill that ageing changed, in the caller's transaction."""
    for s in ATTRS:
        if before[s] != after[s]:
            conn.execute(text("insert into player_attribute_changes (player_id,club_id,source,skill,"
                              "skill_before,skill_after) values (:p,:c,'ageing',:s,:b,:a)"),
                         {"p": player_id, "c": club_id, "s": s, "b": before[s], "a": after[s]})
