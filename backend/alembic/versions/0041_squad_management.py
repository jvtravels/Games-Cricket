"""Squad management: saved line-ups, a line-up per league, a designated wicketkeeper and bowling plans.

- lineup_presets: named, reusable XI (batting order) + 5 Impact nominees per club. Arrays are checked for
  size here; ownership and the engine's XI rules are checked by the API under the club lock, and again when
  a fixture starts (a player sold since the preset was saved makes it fall back, never fail a match).
- league_lineups: which preset a club uses in one league. Deleting the preset removes the assignment.
- club_tactics.keeper_id: the designated wicketkeeper. Display only: no engine reads it.
- club_tactics.bowl_phases: preferred bowlers per phase, {"powerplay"|"middle"|"death": [player ids]}.
  Applied as the manager's standing bowler choice only while the `bowling_plans` flag is on (default off),
  and captured in the immutable match origin at kick-off so replays never change.
"""
from alembic import op

revision = "0041"
down_revision = "0039"

SQL_UP = """
create table lineup_presets (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references clubs(id),
  name text not null check (char_length(btrim(name)) between 1 and 30),
  xi uuid[] not null check (cardinality(xi) = 11),
  bench uuid[] not null check (cardinality(bench) = 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (club_id, name)
);
create index lineup_presets_club_idx on lineup_presets (club_id, created_at);
create table league_lineups (
  club_id uuid not null references clubs(id),
  league_id uuid not null references leagues(id),
  preset_id uuid not null references lineup_presets(id) on delete cascade,
  updated_at timestamptz not null default now(),
  primary key (club_id, league_id)
);
create index league_lineups_preset_idx on league_lineups (preset_id);
alter table club_tactics
  add column keeper_id uuid references players(id),
  add column bowl_phases jsonb not null default '{}'::jsonb check (jsonb_typeof(bowl_phases) = 'object');
insert into feature_flags (name) values ('bowling_plans') on conflict do nothing;
"""
SQL_DOWN = """
delete from feature_flags where name = 'bowling_plans';
alter table club_tactics drop column bowl_phases, drop column keeper_id;
drop table if exists league_lineups;
drop table if exists lineup_presets;
"""


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
