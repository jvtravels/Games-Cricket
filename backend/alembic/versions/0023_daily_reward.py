"""Daily login reward (flag daily_reward, default off): one Coin claim per Indian calendar day with a
7-step streak. Posted through the ledger from the mint account (source 'daily_reward')."""
from alembic import op

revision = "0023"
down_revision = "0022"

SQL_UP = r"""
insert into feature_flags (name) values ('daily_reward') on conflict do nothing;
create table daily_rewards (
  club_id uuid primary key references clubs(id) on delete restrict,
  last_day date not null,
  streak integer not null check (streak >= 1),
  policy_version text not null,
  updated_at timestamptz not null default now()
);
"""
SQL_DOWN = "drop table daily_rewards; delete from feature_flags where name='daily_reward';"


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
