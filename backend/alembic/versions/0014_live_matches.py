"""Live matches: an immutable origin, an append-only command log and per-over results."""
from alembic import op

revision = "0014"
down_revision = "0013"

SQL_UP = r"""
insert into feature_flags (name) values ('live_matches') on conflict do nothing;

create table match_attempts (
  fixture_id uuid primary key references fixtures(id),
  engine_version text not null,
  seed text not null,                        -- private: never in a DTO or log
  origin jsonb not null,                     -- both team snapshots, saved plans applied; private
  playoff boolean not null,
  status text not null default 'live' check (status in ('live','complete')),
  overs_done integer not null default 0 check (overs_done between 0 and 60),
  window_ends_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index match_attempts_due_idx on match_attempts (window_ends_at) where status = 'live';
-- the origin never changes after creation; only progress columns may move
create function match_attempts_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'match_attempts_immutable' using errcode = 'P0001'; end if;
  if new.fixture_id <> old.fixture_id or new.engine_version <> old.engine_version or new.seed <> old.seed
     or new.origin <> old.origin or new.playoff <> old.playoff or new.created_at <> old.created_at
     or new.overs_done < old.overs_done or (old.status = 'complete' and new.status <> 'complete') then
    raise exception 'match_attempts_immutable' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger match_attempts_guard before update or delete on match_attempts
  for each row execute function match_attempts_guard();

-- accepted commands, one row per revision; the last revision for an over wins
create table match_commands (
  id bigserial primary key,
  fixture_id uuid not null references fixtures(id),
  club_id uuid not null references clubs(id),
  over_no integer not null check (over_no between 0 and 59),
  revision integer not null check (revision >= 1),
  command jsonb not null,                    -- private to its club until the match is over
  created_at timestamptz not null default now(),
  unique (fixture_id, club_id, over_no, revision)
);
create table match_overs (
  fixture_id uuid not null references fixtures(id),
  over_no integer not null,
  innings integer not null,
  bowler_id text not null,
  outcomes jsonb not null,
  score text not null,
  created_at timestamptz not null default now(),
  primary key (fixture_id, over_no)
);
create function match_log_immutable() returns trigger language plpgsql as $$
begin raise exception 'match_log_immutable' using errcode = 'P0001'; end $$;
create trigger match_commands_no_change before update or delete on match_commands
  for each row execute function match_log_immutable();
create trigger match_overs_no_change before update or delete on match_overs
  for each row execute function match_log_immutable();
"""
SQL_DOWN = "drop table match_overs; drop table match_commands; drop table match_attempts; " \
           "drop function match_log_immutable; drop function match_attempts_guard; " \
           "delete from feature_flags where name='live_matches';"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
