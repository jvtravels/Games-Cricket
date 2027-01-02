"""Market discovery: watchlist, saved searches and a one-time "ending soon" notice marker.

Nothing here moves money or players. A watch or a saved search is a club's private bookmark; other
clubs never see who watches what. Caps (100 watches, 10 saved searches per club) are enforced in the
service under the club lock; the unique keys below make a double insert impossible."""
from alembic import op

revision = "0031"
down_revision = "0029"

SQL_UP = r"""
create table auction_watches (
  club_id uuid not null references clubs(id) on delete cascade,
  auction_id uuid not null references auctions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (club_id, auction_id)
);
create index auction_watches_auction_idx on auction_watches (auction_id);

create table saved_searches (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references clubs(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  criteria jsonb not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create unique index saved_searches_name_uq on saved_searches (club_id, lower(name));

alter table auctions add column ending_notice_sent_at timestamptz;
"""
SQL_DOWN = r"""
alter table auctions drop column ending_notice_sent_at;
drop table saved_searches;
drop table auction_watches;
"""


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
