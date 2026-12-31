"""Leagues, seasons, memberships (Phase 4 slice 4a). Fixtures come in 4b."""
from alembic import op

revision = "0009"
down_revision = "0008"

SQL_UP = r"""
create table leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 40),
  commissioner_club_id uuid not null references clubs(id),
  visibility text not null check (visibility in ('public','private')),
  created_at timestamptz not null default now()
);

create table seasons (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references leagues(id),
  number integer not null check (number >= 1),
  status text not null default 'recruiting'
    check (status in ('recruiting','active','playoffs','completed','cancelled')),
  capacity integer not null check (capacity in (4,6,8,10)),
  frequency integer not null default 3 check (frequency in (1,2,3,7)),
  timezone text not null,
  start_minute integer not null check (start_minute between 0 and 1439),
  invite_hash text,
  invite_expires_at timestamptz,
  recruiting_deadline timestamptz not null,
  starts_at timestamptz,            -- set when the last seat fills; start at least 10 minutes later
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (league_id, number)
);
-- only one live season per league
create unique index seasons_one_live_per_league on seasons (league_id)
  where status in ('recruiting','active','playoffs');
create unique index seasons_invite_hash_idx on seasons (invite_hash) where invite_hash is not null;
create index seasons_discover_idx on seasons (created_at desc) where status = 'recruiting';

create table season_members (
  season_id uuid not null references seasons(id),
  club_id uuid not null references clubs(id),
  joined_at timestamptz not null default clock_timestamp(),
  primary key (season_id, club_id)
);
create index season_members_club_idx on season_members (club_id);

-- Capacity and the 3-concurrent-seasons cap are enforced by the database. Each trigger takes a
-- row lock first (season / club) so concurrent inserts serialise and see each other's rows.
create function season_members_guard() returns trigger language plpgsql as $$
declare cap integer; st text; n integer;
begin
  select capacity, status into cap, st from seasons where id = new.season_id for update;
  if st <> 'recruiting' then raise exception 'season_not_recruiting' using errcode = 'P0001'; end if;
  select count(*) into n from season_members where season_id = new.season_id;
  if n >= cap then raise exception 'season_full' using errcode = 'P0001'; end if;
  perform 1 from clubs where id = new.club_id for update;
  select count(*) into n from season_members m join seasons s on s.id = m.season_id
    where m.club_id = new.club_id and s.status in ('recruiting','active','playoffs');
  if n >= 3 then raise exception 'club_season_cap' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger season_members_guard_ins before insert on season_members
  for each row execute function season_members_guard();
"""

SQL_DOWN = """
drop table season_members;
drop function season_members_guard();
drop table seasons;
drop table leagues;
"""


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)  # type: ignore[attr-defined]


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
