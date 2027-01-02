"""Guest inactivity release (founder decision 2027-01-01: warn, then release; flag `guest_release`, default off).

`accounts` gains server-recorded activity: `last_seen_at` (database clock, written at most every 10 minutes by an
authenticated request), `is_guest` (from the sign-in token; null = not seen since this migration, false once an
email is linked, never true again) and `guest_notice_at` (when a guest came back after 23+ days away).

A released club is detached from its account (account_id null) and keeps its row, name, ledger accounts, matches
and histories; `released_at` and `released_account_id` record when and from whom. A check keeps the two states
exclusive. `guest_releases` is the audit row of each release. The numbers live in policy guest-release-v1.

Additive. Existing accounts are treated as seen now, so nothing is due for 30 days after the flag is turned on.
Rollback: downgrade re-attaches released clubs to placeholder accounts (status 'deleted', no login), then drops
the table, constraint, columns and flag. No ledger or match row is changed either way."""
from alembic import op

revision = "0048"
down_revision = "0047"

SQL_UP = """
alter table accounts
  add column last_seen_at timestamptz,
  add column is_guest boolean,
  add column guest_notice_at timestamptz;
update accounts set last_seen_at = now();
create index accounts_guest_seen_idx on accounts (last_seen_at) where is_guest and status = 'active';

alter table clubs
  add column released_at timestamptz,
  add column released_account_id uuid references accounts(id) on delete restrict,
  alter column account_id drop not null,
  add constraint clubs_released_state check (
    (account_id is not null and released_at is null and released_account_id is null) or
    (account_id is null and released_at is not null and released_account_id is not null));
create index clubs_released_account_idx on clubs (released_account_id) where released_account_id is not null;

create table guest_releases (
  id bigserial primary key,
  account_id uuid not null references accounts(id) on delete restrict,
  club_id uuid not null unique references clubs(id) on delete restrict,
  policy_version text not null,
  last_seen_at timestamptz not null,
  released_at timestamptz not null default now(),
  players_released integer not null check (players_released >= 0),
  trades_closed integer not null check (trades_closed >= 0),
  seasons_left integer not null check (seasons_left >= 0)
);
create index guest_releases_account_idx on guest_releases (account_id, released_at desc);

insert into feature_flags (name) values ('guest_release') on conflict do nothing;
"""

SQL_DOWN = """
delete from feature_flags where name='guest_release';
drop table guest_releases;
do $$
declare r record; placeholder uuid;
begin
  for r in select id from clubs where account_id is null loop
    insert into accounts (auth_subject, status) values (null, 'deleted') returning id into placeholder;
    update clubs set account_id = placeholder, released_at = null, released_account_id = null where id = r.id;
  end loop;
end $$;
alter table clubs drop constraint clubs_released_state;
drop index clubs_released_account_idx;
alter table clubs drop column released_at, drop column released_account_id, alter column account_id set not null;
drop index accounts_guest_seen_idx;
alter table accounts drop column last_seen_at, drop column is_guest, drop column guest_notice_at;
"""


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
