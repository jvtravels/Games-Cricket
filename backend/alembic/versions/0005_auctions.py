"""Auctions, proxy maxima, reservations, append-only bid history."""
from alembic import op

revision = "0005"
down_revision = "0004"

SQL_UP = r"""
create sequence bid_seq;

create table auctions (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references players(id) on delete restrict,
  seller_club_id uuid references clubs(id) on delete restrict,   -- null = system lot
  kind text not null default 'peer' check (kind in ('peer','system')),
  reserve_lakh integer not null check (reserve_lakh between 10 and 10000),
  status text not null default 'open' check (status in ('open','pending','sold','expired','cancelled')),
  current_price_lakh integer not null check (current_price_lakh >= reserve_lakh),
  leading_club_id uuid references clubs(id) on delete restrict,
  original_end_at timestamptz not null,
  end_at timestamptz not null,
  pending_until timestamptz,
  bid_count integer not null default 0 check (bid_count >= 0),
  revision bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'system') = (seller_club_id is null)),
  check (end_at >= original_end_at),
  check (end_at <= original_end_at + interval '120 seconds'),   -- anti-snipe cap
  check ((leading_club_id is null) = (bid_count = 0)),
  check (leading_club_id is null or leading_club_id is distinct from seller_club_id)
);
create unique index auctions_one_live_per_player on auctions (player_id)
  where status in ('open','pending');
create index auctions_status_end_idx on auctions (status, end_at);
create index auctions_seller_idx on auctions (seller_club_id, status);

create table bid_maxima (
  auction_id uuid not null references auctions(id) on delete restrict,
  bidder_club_id uuid not null references clubs(id) on delete restrict,
  max_lakh integer not null check (max_lakh between 1 and 1000000),
  seq bigint not null,
  updated_at timestamptz not null default now(),
  primary key (auction_id, bidder_club_id)
);
create index bid_maxima_bidder_idx on bid_maxima (bidder_club_id);

create table reservations (
  id uuid primary key default gen_random_uuid(),
  auction_id uuid not null unique references auctions(id) on delete restrict,
  club_id uuid not null references clubs(id) on delete restrict,
  max_lakh integer not null check (max_lakh > 0),
  status text not null default 'active' check (status in ('active','released','settled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reservations_club_active_idx on reservations (club_id) where status = 'active';

create table bid_history (
  id bigserial primary key,
  auction_id uuid not null references auctions(id) on delete restrict,
  bidder_club_id uuid not null references clubs(id) on delete restrict,
  seq bigint not null unique,
  max_lakh integer not null,            -- private; never in a public DTO
  price_after_lakh integer not null,
  leader_after_club_id uuid not null references clubs(id) on delete restrict,
  extended boolean not null default false,
  created_at timestamptz not null default now()
);
create index bid_history_auction_idx on bid_history (auction_id, id);

create function bid_history_immutable() returns trigger language plpgsql as $$
begin raise exception 'bid_history is append-only'; end $$;
create trigger bid_history_no_change before update or delete on bid_history
  for each row execute function bid_history_immutable();
create trigger bid_history_no_truncate before truncate on bid_history
  for each statement execute function bid_history_immutable();
"""

SQL_DOWN = """
drop table bid_history, reservations, bid_maxima, auctions;
drop function bid_history_immutable();
drop sequence bid_seq;
"""


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)  # type: ignore[attr-defined]


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
