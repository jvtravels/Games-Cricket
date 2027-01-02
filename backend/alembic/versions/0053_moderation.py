"""Content moderation (flag `moderation`, default off).

- Players can report a league (support_reports.subject_league_id) and use the new category 'offensive_name'.
  Reporting stays always on, like the rest of support reports.
- Staff members get a second role, 'moderator'. Only moderators can act, and only while the flag is on.
- moderation_actions: an append-only record of each staff action (rename a club or league, unlist a league,
  suspend or unsuspend an account) with the reason, the old and new value and the report it answers.
  Renames count as strikes against the owner's account (policy in app/domains/moderation/policy.py).
- clubs.rename_allowed: set when a moderator renames a club, so the owner can pick a new name once.

Additive only. Rollback: downgrade drops the new table, columns, constraint changes and flag. Before a
downgrade, any 'moderator' staff row and 'offensive_name' report must be changed or the constraint restore
fails (that failure is intended: it refuses to lose data silently)."""
from alembic import op

revision = "0053"
down_revision = "0052"

SQL_UP = r"""
insert into feature_flags (name) values ('moderation') on conflict do nothing;

alter table staff_members drop constraint staff_members_role_check;
alter table staff_members add constraint staff_members_role_check check (role in ('viewer','moderator'));

alter table support_reports add column subject_league_id uuid references leagues(id);
alter table support_reports drop constraint support_reports_category_check;
alter table support_reports add constraint support_reports_category_check
  check (category in ('bug','player_conduct','account','payment_question','offensive_name','other'));

alter table clubs add column rename_allowed boolean not null default false;

create table moderation_actions (
  id uuid primary key default gen_random_uuid(),
  staff_account_id uuid not null references accounts(id),
  kind text not null check (kind in ('club_rename','league_rename','league_unlist','suspend','unsuspend')),
  target_account_id uuid references accounts(id),
  club_id uuid references clubs(id),
  league_id uuid references leagues(id),
  -- no foreign key on purpose: account purge deletes the reporter's support_reports (free text, personal
  -- data), and this append-only table must not block that or be rewritten by an on-delete action.
  report_id uuid,
  reason text not null check (char_length(reason) between 5 and 500 and reason = btrim(reason)),
  old_value text,
  new_value text,
  strike boolean not null default false,
  severe boolean not null default false,
  policy_version text not null,
  at timestamptz not null default now(),
  check (kind not in ('club_rename') or club_id is not null),
  check (kind not in ('league_rename','league_unlist') or league_id is not null),
  check (kind not in ('suspend','unsuspend') or target_account_id is not null)
);
create index moderation_actions_target on moderation_actions (target_account_id, at desc);
create function moderation_actions_immutable() returns trigger language plpgsql as
$$ begin raise exception 'moderation_actions is append-only'; end $$;
create trigger moderation_actions_no_change before update or delete on moderation_actions
  for each row execute function moderation_actions_immutable();
"""

SQL_DOWN = r"""
drop table moderation_actions;
drop function moderation_actions_immutable();
alter table clubs drop column rename_allowed;
alter table support_reports drop constraint support_reports_category_check;
alter table support_reports add constraint support_reports_category_check
  check (category in ('bug','player_conduct','account','payment_question','other'));
alter table support_reports drop column subject_league_id;
alter table staff_members drop constraint staff_members_role_check;
alter table staff_members add constraint staff_members_role_check check (role in ('viewer'));
delete from feature_flags where name='moderation';
"""


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
