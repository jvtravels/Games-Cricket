"""Account deletion: deactivate now, anonymise after a grace period."""
from alembic import op

revision = "0013"
down_revision = "0012"

SQL_UP = r"""
alter table accounts add column deletion_requested_at timestamptz;
alter table accounts add column deletion_purge_at timestamptz;
alter table accounts add constraint accounts_deletion_consistent
  check ((status = 'deleting') = (deletion_purge_at is not null) or status = 'deleted');
create index accounts_purge_due_idx on accounts (deletion_purge_at) where status = 'deleting';
"""
SQL_DOWN = "drop index if exists accounts_purge_due_idx; " \
           "alter table accounts drop constraint if exists accounts_deletion_consistent; " \
           "alter table accounts drop column if exists deletion_purge_at; " \
           "alter table accounts drop column if exists deletion_requested_at;"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
