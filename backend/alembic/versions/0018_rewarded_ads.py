"""Rewarded video offers (flag ads_rewarded, default off). Rewards post to the ledger only after a
verified network callback; caps and amounts are a versioned policy in code."""
from alembic import op

revision = "0018"
down_revision = "0017"

SQL_UP = r"""
insert into feature_flags (name) values ('ads_rewarded') on conflict do nothing;

create table ad_offers (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references clubs(id) on delete restrict,
  currency text not null check (currency in ('purse','coins')),
  amount integer not null check (amount > 0),
  placement text not null,
  policy_version text not null,
  status text not null default 'issued' check (status in ('issued','granted','expired')),
  provider_txn text unique,
  journal_tx_id uuid references journal_tx(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  granted_at timestamptz,
  check ((status = 'granted') = (granted_at is not null))
);
-- at most one open offer per club
create unique index ad_offers_one_open on ad_offers (club_id) where status = 'issued';
create index ad_offers_club_granted on ad_offers (club_id, currency, granted_at) where status = 'granted';
"""
SQL_DOWN = "drop table ad_offers; delete from feature_flags where name='ads_rewarded';"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
