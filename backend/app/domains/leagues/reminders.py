"""Fixture reminder (opt-in, category `match_reminder`): once per fixture, about an hour before kick-off.

The marker column plus `skip locked` make the sweep safe from any number of workers. The marker is set even
for clubs that did not opt in, so switching the preference on later never sends a burst of old reminders."""
from sqlalchemy import Connection, Engine, text

from app.db import run_in_transaction
from app.domains.clubs.inbox import opted_in
from app.workers.queue import outbox_add

REMINDER_S = 3600


def notify_soon(engine: Engine, limit: int = 100) -> int:
    def work(c: Connection) -> int:
        rows = c.execute(text(
            "update fixtures set reminder_sent_at=now() where id in (select id from fixtures where "
            "status='scheduled' and reminder_sent_at is null and scheduled_at > now() and "
            "scheduled_at <= now() + make_interval(secs => :w) order by scheduled_at, id limit :n "
            "for update skip locked) returning id, season_id, home_club_id, away_club_id, scheduled_at"),
            {"w": REMINDER_S, "n": limit}).all()
        for f in sorted(rows, key=lambda r: str(r.id)):
            for club in sorted((f.home_club_id, f.away_club_id), key=str):
                if opted_in(c, club, "match_reminder"):
                    outbox_add(c, topic=f"club:{club}", kind="fixture.reminder", resource_id=str(f.id),
                               payload={"fixture_id": str(f.id), "season_id": str(f.season_id),
                                        "starts_at": f.scheduled_at.isoformat()})
        return len(rows)
    return int(run_in_transaction(engine, work))
