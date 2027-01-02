"""Toss decision: one immutable choice per match, by the toss winner, inside the toss window."""
from alembic import op

revision = "0015"
down_revision = "0014"

SQL_UP = r"""
create table match_tosses (
  fixture_id uuid primary key references fixtures(id),
  club_id uuid not null references clubs(id),
  choice text not null check (choice in ('bat','field')),
  created_at timestamptz not null default now()
);
create trigger match_tosses_no_change before update or delete on match_tosses
  for each row execute function match_log_immutable();
"""
SQL_DOWN = "drop table match_tosses;"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
