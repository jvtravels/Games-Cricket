"""Cosmetic shop (flag shop, default off): fixed catalogue priced in Coins, no rating or tactical effect.
Coins spent are burned through the ledger (source 'shop'). Items are never purchasable with money."""
from alembic import op

revision = "0022"
down_revision = "0021"

SQL_UP = r"""
insert into feature_flags (name) values ('shop') on conflict do nothing;

create table shop_items (
  sku text primary key,
  kind text not null check (kind in ('crest','banner')),
  name text not null,
  price_coins integer not null check (price_coins >= 0),
  active boolean not null default true,
  sort integer not null default 0
);
create table club_items (
  club_id uuid not null references clubs(id) on delete restrict,
  sku text not null references shop_items(sku),
  journal_tx_id uuid references journal_tx(id),
  acquired_at timestamptz not null default now(),
  primary key (club_id, sku)
);
create table club_equipped (
  club_id uuid not null references clubs(id) on delete restrict,
  kind text not null check (kind in ('crest','banner')),
  sku text not null,
  primary key (club_id, kind),
  foreign key (club_id, sku) references club_items(club_id, sku)
);
insert into shop_items (sku,kind,name,price_coins,sort) values
 ('crest-saffron','crest','Saffron crest',60,1),
 ('crest-lagoon','crest','Lagoon crest',60,2),
 ('crest-plum','crest','Plum crest',80,3),
 ('crest-slate','crest','Slate crest',80,4),
 ('banner-stripes','banner','Pinstripe banner',100,5),
 ('banner-chevron','banner','Chevron banner',100,6),
 ('banner-floodlit','banner','Floodlit banner',120,7),
 ('banner-seam','banner','Seam banner',120,8);
"""
SQL_DOWN = "drop table club_equipped; drop table club_items; drop table shop_items; delete from feature_flags where name='shop';"


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
