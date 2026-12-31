"""Training: per-skill XP, weekly accepted-session ledger, growth cycle."""
from alembic import op

revision = "0004"
down_revision = "0003"

SQL_UP = r"""
alter table players add column growth_cycle integer;

create table training_xp (
  player_id uuid not null references players(id) on delete restrict,
  skill text not null check (skill in ('batting','bowling','fielding','power','accuracy',
                                        'spin_handling','pace_handling','composure')),
  xp integer not null check (xp >= 0),
  primary key (player_id, skill)
);

create table training_events (
  id bigserial primary key,
  player_id uuid not null references players(id) on delete restrict,
  club_id uuid not null references clubs(id) on delete restrict,
  week integer not null,
  skill text not null,
  xp_gained integer not null check (xp_gained >= 0),
  skill_before smallint not null,
  skill_after smallint not null,
  created_at timestamptz not null default now(),
  unique (player_id, week),                 -- one accepted session per player per week, ever
  check (skill_after >= skill_before)
);
create index training_events_club_idx on training_events (club_id, week);
"""

SQL_DOWN = "drop table training_events, training_xp; alter table players drop column growth_cycle;"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)  # type: ignore[attr-defined]


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
