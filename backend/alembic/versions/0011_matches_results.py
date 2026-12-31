"""Match results, season rewards (Phase 4 slice 4c). Results are immutable."""
from alembic import op

revision = "0011"
down_revision = "0010"

SQL_UP = r"""
create table matches (
  fixture_id uuid primary key references fixtures(id),
  engine_version text not null,
  seed text not null,                -- private: never in a DTO or log
  mode text not null check (mode in ('auto','live')),
  outcome text not null check (outcome in ('home','away','tie','no_contest')),
  winner_club_id uuid references clubs(id),
  reason text,
  home_runs integer not null default 0, home_wickets integer not null default 0,
  home_balls integer not null default 0,   -- balls for NRR (120 when all out)
  away_runs integer not null default 0, away_wickets integer not null default 0,
  away_balls integer not null default 0,
  created_at timestamptz not null default now(),
  check ((outcome in ('home','away')) = (winner_club_id is not null))
);
create function matches_immutable() returns trigger language plpgsql as $$
begin raise exception 'matches_immutable' using errcode = 'P0001'; end $$;
create trigger matches_no_update before update or delete on matches
  for each row execute function matches_immutable();

create table season_rewards (
  season_id uuid not null references seasons(id),
  club_id uuid not null references clubs(id),
  kind text not null check (kind in ('champion','runner_up','participation')),
  amount_lakh integer not null check (amount_lakh >= 0),
  paid boolean not null,
  reason text,
  created_at timestamptz not null default now(),
  primary key (season_id, club_id)
);
alter table seasons add column champion_club_id uuid references clubs(id);
"""

SQL_DOWN = "alter table seasons drop column champion_club_id; drop table season_rewards; " \
           "drop table matches; drop function matches_immutable();"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)  # type: ignore[attr-defined]


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
