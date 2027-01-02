"""Direct trades: offers, items, immutable receipts (ADR 0004)."""
from alembic import op

revision = "0007"
down_revision = "0006"

SQL_UP = r"""
create table trade_offers (
  id uuid primary key,
  proposer_club_id uuid not null references clubs(id),
  recipient_club_id uuid not null references clubs(id),
  status text not null default 'open'
    check (status in ('open','accepted','declined','cancelled','expired','countered')),
  topup_lakh integer not null default 0 check (topup_lakh between 0 and 1500),
  fee_lakh integer not null default 0 check (fee_lakh >= 0),
  counter_of uuid references trade_offers(id),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  check (proposer_club_id <> recipient_club_id)
);
create index trade_offers_recipient_idx on trade_offers (recipient_club_id, created_at desc);
create index trade_offers_proposer_idx on trade_offers (proposer_club_id, created_at desc);
create index trade_offers_open_expiry_idx on trade_offers (expires_at) where status = 'open';

create table trade_items (
  offer_id uuid not null references trade_offers(id),
  player_id uuid not null references players(id),
  side text not null check (side in ('give','get')),  -- give: proposer's player, get: recipient's
  open boolean not null default true,
  primary key (offer_id, player_id)
);
-- a player can sit in only one open offer
create unique index trade_items_one_open_per_player on trade_items (player_id) where open;

create table trade_receipts (
  offer_id uuid primary key references trade_offers(id),
  proposer_club_id uuid not null,
  recipient_club_id uuid not null,
  give_player_ids uuid[] not null,
  get_player_ids uuid[] not null,
  topup_lakh integer not null,
  fee_lakh integer not null,
  created_at timestamptz not null default now()
);
create function trade_receipts_immutable() returns trigger language plpgsql as $$
begin raise exception 'trade_receipts is append-only'; end $$;
create trigger trade_receipts_no_change before update or delete on trade_receipts
  for each row execute function trade_receipts_immutable();
create trigger trade_receipts_no_truncate before truncate on trade_receipts
  for each statement execute function trade_receipts_immutable();
"""

SQL_DOWN = """
drop table trade_receipts;
drop function trade_receipts_immutable();
drop table trade_items;
drop table trade_offers;
"""


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)  # type: ignore[attr-defined]


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
