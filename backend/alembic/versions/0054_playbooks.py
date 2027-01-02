"""Tactical playbooks (policy playbook-v1, flag `playbooks`, default off).

club_playbooks: a club's saved playbooks. Each is an ordered list of rules (order is priority) with a scope:
'any' (usable anywhere), 'league' (this competition) or 'opponent' (this club). At kick-off the match takes the
opponent playbook, else the league one, else the club's default. The database guarantees one default per club,
that only an 'any' playbook can be the default, and one playbook per league and per opponent.
The number of playbooks and rules per playbook are policy limits (app/domains/match/playbook.POLICY), checked
in the same transaction under the club lock.

match_playbook_actions: what each club's playbook did in a finished match (the post-match tactical history).
Written with the result in the same transaction and never changed. Each club can only read its own rows: an
opponent's tactics are never shown."""
from alembic import op

revision = "0054"
down_revision = "0053"

SQL_UP = r"""
create table club_playbooks (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references clubs(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  rules jsonb not null default '[]'::jsonb check (jsonb_typeof(rules) = 'array'),
  scope text not null default 'any' check (scope in ('any','league','opponent')),
  scope_id uuid,
  is_default boolean not null default false,
  policy_version text not null,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((scope = 'any') = (scope_id is null)),
  check (not is_default or scope = 'any'),
  check (scope <> 'opponent' or scope_id <> club_id)
);
create index club_playbooks_club_idx on club_playbooks (club_id);
create unique index club_playbooks_one_default on club_playbooks (club_id) where is_default;
create unique index club_playbooks_one_per_scope on club_playbooks (club_id, scope, scope_id) where scope <> 'any';

create table match_playbook_actions (
  fixture_id uuid not null references fixtures(id),
  club_id uuid not null references clubs(id) on delete cascade,
  seq integer not null check (seq >= 0),
  playbook_id uuid,
  playbook_name text not null,
  innings smallint not null check (innings >= 1),
  over_no smallint not null check (over_no >= 0),
  rule_index smallint not null check (rule_index >= 0),
  trigger text not null,
  threshold integer,
  action text not null,
  detail jsonb not null default '{}'::jsonb,
  primary key (fixture_id, club_id, seq)
);
create index match_playbook_actions_club_idx on match_playbook_actions (club_id, fixture_id);

insert into feature_flags (name) values ('playbooks') on conflict do nothing;
"""

SQL_DOWN = r"""
delete from feature_flags where name = 'playbooks';
drop table match_playbook_actions;
drop table club_playbooks;
"""


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
