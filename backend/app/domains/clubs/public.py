"""A club as any manager may see it (CL-03 to CL-05): identity, record, trophies, form and best players.

Rules (docs/SCREEN_MATRIX s39, CLAUDE.md d): never balances, transactions, account ids, emails,
potential or retirement age. Platform clubs and clubs of deleted or suspended accounts are not found.
"""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.domains.friends.service import head_to_head
from app.domains.progress.service import profile

RECENT = 5
TOP_PLAYERS = 5


def public_profile(conn: Connection, me: UUID, club_id: UUID, *, include_hosts: bool = False) -> dict[str, Any]:
    """Public page of a manager's club. Host clubs (run by the game) are left out unless include_hosts, which
    opposition analysis sets so a manager can scout the host clubs they meet."""
    c = conn.execute(text(
        "select c.id, c.name, c.city, c.created_at, c.crest, c.kit_primary, c.kit_secondary, c.kit_pattern "
        "from clubs c left join accounts a on a.id=c.account_id "
        "where c.id=:c and ((not c.is_platform and a.status in ('active','onboarding')) or (c.is_platform and :h))"),
        {"c": club_id, "h": include_hosts}).mappings().first()
    if c is None:
        raise ApiError(404, Reason.NOT_FOUND, "Club not found.")
    prof = profile(conn, club_id)
    rec = prof["record"]
    runner_ups = conn.execute(text(
        "select count(*) from season_rewards where club_id=:c and kind='runner_up'"), {"c": club_id}).scalar_one()
    trophies = conn.execute(text(
        "select r.kind, l.name as league_name, s.number as season_number, r.created_at as at "
        "from season_rewards r join seasons s on s.id=r.season_id join leagues l on l.id=s.league_id "
        "where r.club_id=:c and r.kind in ('champion','runner_up') order by r.created_at desc, s.id"),
        {"c": club_id}).mappings().all()
    recent = conn.execute(text(
        "select f.id as fixture_id, f.scheduled_at as at, m.winner_club_id, m.reason as result_text, "
        "case when f.home_club_id=:c then a.name else h.name end as opponent_name, "
        "case when f.home_club_id=:c then f.away_club_id else f.home_club_id end as opponent_id "
        "from fixtures f join matches m on m.fixture_id=f.id "
        "join clubs h on h.id=f.home_club_id join clubs a on a.id=f.away_club_id "
        "where (f.home_club_id=:c or f.away_club_id=:c) and f.status in ('completed','no_contest') "
        "order by f.scheduled_at desc, f.id desc limit :n"), {"c": club_id, "n": RECENT}).mappings().all()
    top = conn.execute(text(
        "select id, name, role, age, rating from players where club_id=:c and status='owned' "
        "order by rating desc, id limit :n"), {"c": club_id, "n": TOP_PLAYERS}).mappings().all()
    played = rec["played"]
    return {
        "id": c["id"], "name": c["name"], "city": c["city"], "founded_at": c["created_at"],
        "is_me": club_id == me,
        "badge": {"name": c["name"], "crest": c["crest"], "kit_primary": c["kit_primary"],
                  "kit_secondary": c["kit_secondary"], "kit_pattern": c["kit_pattern"]},
        "reputation": prof["reputation"],
        "record": {**rec, "runner_ups": runner_ups,
                   "win_pct": round(100 * rec["wins"] / played) if played else None},
        "trophies": [dict(t) for t in trophies],
        "achievements": [{"key": a["key"], "title": a["title"], "earned_at": a["earned_at"]}
                         for a in prof["achievements"] if a["earned"]],
        "recent": [{"fixture_id": r["fixture_id"], "at": r["at"], "opponent_id": r["opponent_id"],
                    "opponent_name": r["opponent_name"], "result_text": r["result_text"],
                    "won": None if r["winner_club_id"] is None else r["winner_club_id"] == club_id}
                   for r in recent],
        "top_players": [dict(p) for p in top],
        "head_to_head": None if club_id == me else head_to_head(conn, me, club_id),
    }
