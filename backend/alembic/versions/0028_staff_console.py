"""Staff console foundation (flag staff_console, default off): staff membership and an append-only audit log."""
from alembic import op

revision = "0028"
down_revision = "0027"

SQL_UP = r"""
insert into feature_flags (name) values ('staff_console') on conflict do nothing;
create table staff_members (
  account_id uuid primary key references accounts(id),
  role text not null check (role in ('viewer')),
  created_at timestamptz not null default now()
);
create table staff_audit (
  id bigint generated always as identity primary key,
  account_id uuid not null references accounts(id),
  action text not null,
  at timestamptz not null default now()
);
create function staff_audit_immutable() returns trigger language plpgsql as
$$ begin raise exception 'staff_audit is append-only'; end $$;
create trigger staff_audit_no_change before update or delete on staff_audit
  for each row execute function staff_audit_immutable();
"""
SQL_DOWN = r"""
drop table staff_audit;
drop function staff_audit_immutable();
drop table staff_members;
delete from feature_flags where name='staff_console';
"""


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
