"""Login-record erasure queue. When an account is anonymised its auth subject moves here, and a job asks
the identity provider to delete that login. The subject is dropped once the provider confirms."""
from alembic import op

revision = "0021"
down_revision = "0020"

SQL_UP = r"""
create table auth_erasures (
  account_id uuid primary key references accounts(id) on delete restrict,
  auth_subject text,
  created_at timestamptz not null default now(),
  attempts integer not null default 0,
  last_attempt_at timestamptz,
  erased_at timestamptz,
  check ((erased_at is null) = (auth_subject is not null))
);
create index auth_erasures_pending on auth_erasures (created_at) where erased_at is null;
"""
SQL_DOWN = "drop table auth_erasures;"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
