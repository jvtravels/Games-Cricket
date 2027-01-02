"""Fixtures and per-club slot reservations (Phase 4 slice 4b)."""
from alembic import op

revision = "0010"
down_revision = "0009"

SQL_UP = r"""
create table fixtures (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references seasons(id),
  stage text not null default 'league' check (stage in ('league','semi','final')),
  round integer not null check (round >= 1),
  home_club_id uuid not null references clubs(id),
  away_club_id uuid not null references clubs(id),
  scheduled_at timestamptz not null,
  status text not null default 'scheduled'
    check (status in ('scheduled','live','completed','no_contest','cancelled')),
  created_at timestamptz not null default now(),
  check (home_club_id <> away_club_id)
);
create unique index fixtures_league_pair on fixtures (season_id, least(home_club_id, away_club_id),
  greatest(home_club_id, away_club_id)) where stage = 'league';
create index fixtures_season_idx on fixtures (season_id, scheduled_at);

-- one row per (fixture, club): a club cannot hold two fixtures in the same 30-minute slot across
-- ALL seasons, and cannot be in two live fixtures.
create table fixture_clubs (
  fixture_id uuid not null references fixtures(id) on delete cascade,
  club_id uuid not null references clubs(id),
  slot_start timestamptz not null,
  live boolean not null default false,
  primary key (fixture_id, club_id),
  constraint fixture_clubs_slot_uniq unique (club_id, slot_start),
  check (slot_start = date_bin('30 minutes', slot_start, timestamptz '2000-01-01 00:00+00'))
);
create unique index fixture_clubs_one_live on fixture_clubs (club_id) where live;
create index fixture_clubs_club_idx on fixture_clubs (club_id, slot_start);
"""

SQL_DOWN = "drop table fixture_clubs; drop table fixtures;"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)  # type: ignore[attr-defined]


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
