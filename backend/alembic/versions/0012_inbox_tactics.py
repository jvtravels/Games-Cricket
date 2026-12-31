"""In-app inbox cursor and club tactics (captain / vice-captain / match plans)."""
from alembic import op

revision = "0012"
down_revision = "0011"

SQL_UP = r"""
create table inbox_cursor (
  club_id uuid primary key references clubs(id),
  last_read_seq bigint not null default 0 check (last_read_seq >= 0),
  updated_at timestamptz not null default now()
);
create table club_tactics (
  club_id uuid primary key references clubs(id),
  captain_id uuid references players(id),
  vice_id uuid references players(id),
  bat_plan text not null default 'adaptive' check (bat_plan in ('safe','balanced','attack','adaptive')),
  bowl_plan text not null default 'adaptive' check (bowl_plan in ('safe','balanced','attack','adaptive')),
  impact_plan text not null default 'manual' check (impact_plan in ('manual','auto')),
  version bigint not null default 1,
  updated_at timestamptz not null default now(),
  check (captain_id is null or vice_id is null or captain_id <> vice_id)
);
create index players_age_due_idx on players (status, created_at) where status in ('owned','system_pool');
create index outbox_club_topic_idx on outbox (topic, seq) where topic like 'club:%';
"""
SQL_DOWN = "drop index if exists outbox_club_topic_idx; drop index if exists players_age_due_idx; " \
           "drop table if exists club_tactics; drop table if exists inbox_cursor;"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
