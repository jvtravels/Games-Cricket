"""Buy Now price on listings; weekly market cycles for the system lot feeder."""
from alembic import op

revision = "0006"
down_revision = "0005"

SQL_UP = r"""
alter table auctions add column buy_now_lakh integer
  check (buy_now_lakh is null or (buy_now_lakh > reserve_lakh and buy_now_lakh <= 20000));
alter table auctions add constraint auctions_no_buy_now_on_system
  check (kind = 'peer' or buy_now_lakh is null);

create table market_cycles (
  week integer primary key,                 -- UTC week index (Monday start), same as training
  quota integer not null check (quota >= 0),
  issued integer not null default 0 check (issued >= 0),
  policy_version text not null,
  updated_at timestamptz not null default now()
);
create index players_pool_idx on players (created_at) where status = 'system_pool';
"""

SQL_DOWN = """
drop index players_pool_idx;
drop table market_cycles;
alter table auctions drop constraint auctions_no_buy_now_on_system;
alter table auctions drop column buy_now_lakh;
"""


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)  # type: ignore[attr-defined]


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
