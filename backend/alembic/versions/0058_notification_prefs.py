"""Notification preferences and the fixture reminder marker (policy notify-v1).

`notification_prefs` holds one row per club and category when the club has changed a default. A missing
row means the default: everything is on except `match_reminder`, which is opt-in. Preferences only decide
what the club is shown and which optional reminders are written; the outbox stays the single record of events.
`fixtures.reminder_sent_at` makes the once-per-fixture reminder sweep safe to run from any number of workers."""
from alembic import op

<<<<<<<< HEAD:backend/alembic/versions/0058_notification_prefs.py
revision = "0058"
down_revision = "0057"
========
revision = "0057"
down_revision = "0056"
>>>>>>>> origin/feat/notifications-standalone:backend/alembic/versions/0057_notification_prefs.py

SQL_UP = r"""
create table notification_prefs (
  club_id uuid not null references clubs(id) on delete cascade,
  category text not null check (category in ('match_reminder','match_result','support_reply','social','lineup')),
  enabled boolean not null,
  updated_at timestamptz not null default now(),
  primary key (club_id, category)
);

alter table fixtures add column reminder_sent_at timestamptz;
create index fixtures_reminder_due on fixtures (scheduled_at) where status = 'scheduled' and reminder_sent_at is null;
"""
SQL_DOWN = r"""
drop index fixtures_reminder_due;
alter table fixtures drop column reminder_sent_at;
drop table notification_prefs;
"""


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
