"""Players, lineup, player history, private club secrets."""
from alembic import op

revision = "0003"
down_revision = "0002"

SQL_UP = r"""
create table club_secrets (
  club_id uuid primary key references clubs(id) on delete restrict,
  starter_seed bigint not null,
  engine_version text not null default 'v3'
);
revoke all on club_secrets from public;

create table players (
  id uuid primary key default gen_random_uuid(),
  club_id uuid references clubs(id) on delete restrict,
  status text not null default 'owned'
    check (status in ('owned','system_pool','retired','released')),
  name text not null,
  role text not null check (role in ('Opener','Anchor','Middle order','Finisher','Wicketkeeper',
                                     'All-rounder','Fast bowler','Spinner')),
  batting smallint not null check (batting between 0 and 99),
  bowling smallint not null check (bowling between 0 and 99),
  fielding smallint not null check (fielding between 0 and 99),
  pace_handling smallint not null check (pace_handling between 0 and 99),
  spin_handling smallint not null check (spin_handling between 0 and 99),
  power smallint not null check (power between 0 and 99),
  accuracy smallint not null check (accuracy between 0 and 99),
  composure smallint not null check (composure between 0 and 99),
  form smallint not null default 0,
  rating smallint not null check (rating between 0 and 99),
  potential smallint not null check (potential between 0 and 99),
  age smallint not null check (age between 15 and 50),
  retire_age smallint not null,           -- private, never in a DTO
  growth smallint not null default 0,
  last_training_week integer,
  last_age_cycle integer,
  nontradable boolean not null default false,
  starter_lock_until timestamptz,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'owned') = (club_id is not null))
);
create index players_club_status_role_idx on players (club_id, status, role);

create table player_history (
  id bigserial primary key,
  player_id uuid not null references players(id) on delete restrict,
  club_id uuid references clubs(id) on delete restrict,
  from_status text,
  to_status text not null,
  reason text not null,
  effective_at timestamptz not null default now()
);
create index player_history_player_idx on player_history (player_id, id);

create table lineup_members (
  club_id uuid not null references clubs(id) on delete restrict,
  player_id uuid not null references players(id) on delete restrict,
  kind text not null check (kind in ('XI','bench')),
  ordinal smallint not null check (ordinal between 1 and 11),
  primary key (club_id, player_id),
  unique (club_id, kind, ordinal),
  check (kind = 'XI' or ordinal <= 5)
);
"""

SQL_DOWN = "drop table lineup_members, player_history, players, club_secrets;"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)  # type: ignore[attr-defined]


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
