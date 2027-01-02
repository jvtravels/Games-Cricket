"""Cycle purse grant (flag purse_grant, default off). One claim per club per 28-day cycle, posted to the
ledger from the mint account. Amount and cycle length are a versioned policy in code."""
from alembic import op

revision = "0020"
down_revision = "0019"

SQL_UP = r"""
insert into feature_flags (name) values ('purse_grant') on conflict do nothing;

create table purse_grants (
  club_id uuid not null references clubs(id) on delete restrict,
  cycle_no integer not null check (cycle_no >= 0),
  amount_lakh integer not null check (amount_lakh > 0),
  policy_version text not null,
  journal_tx_id uuid not null references journal_tx(id),
  claimed_at timestamptz not null default now(),
  primary key (club_id, cycle_no)
);
"""
SQL_DOWN = "drop table purse_grants; delete from feature_flags where name='purse_grant';"


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
