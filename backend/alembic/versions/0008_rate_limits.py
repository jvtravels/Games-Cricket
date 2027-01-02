"""Postgres-backed fixed-window rate limits (no Redis)."""
from alembic import op

revision = "0008"
down_revision = "0007"

SQL_UP = r"""
create table rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, window_start)
);
"""
SQL_DOWN = "drop table rate_limits;"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)  # type: ignore[attr-defined]


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
