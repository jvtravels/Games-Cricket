"""Support reports, screen 48 (founder decision 2027-01-01): an in-app report stored on the server and shown
in the staff console. No public email address.

One row per report. The account and club come from the server (never the client); the optional subject
references (a fixture, another club) are checked by the API. Status moves open -> resolved once, by a staff
member, and the table constraints keep status, resolved_at and resolved_by consistent. Message bodies are
personal data: included in the owner's export and deleted when the account is purged.

No feature flag: reporting is always available. The staff list and resolve routes stay behind the existing
staff_console flag, staff membership and MFA.

Additive only. Rollback: downgrade drops the table and its indexes; nothing else is changed.
(down_revision is re-pointed at merge time if another migration lands first.)"""
from alembic import op

revision = "0047"
down_revision = "0045"

SQL_UP = r"""
create table support_reports (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id),
  club_id uuid references clubs(id),
  category text not null
    check (category in ('bug','player_conduct','account','payment_question','other')),
  fixture_id uuid references fixtures(id),
  subject_club_id uuid references clubs(id),
  message text not null
    check (char_length(message) between 10 and 2000 and message = btrim(message)),
  status text not null default 'open' check (status in ('open','resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references accounts(id),
  check ((status = 'open' and resolved_at is null and resolved_by is null)
      or (status = 'resolved' and resolved_at is not null and resolved_by is not null
          and resolved_at >= created_at)),
  check (subject_club_id is null or club_id is null or subject_club_id <> club_id)
);
create index support_reports_account_recent on support_reports (account_id, created_at desc);
create index support_reports_open_oldest on support_reports (created_at) where status = 'open';
"""

SQL_DOWN = r"""
drop table support_reports;
"""


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
