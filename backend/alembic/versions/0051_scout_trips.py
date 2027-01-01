"""Weekly scouting trips (policy scout-v2, flag `scouting`, still default off).

A club sends a scout once per week (weeks start Monday, Asia/Kolkata, on the DATABASE clock) with search
criteria it chooses. The trip costs Coins (burned through the ledger) and finds three young prospects. The
club may sign at most one of the three, paying Purse (burned through the ledger); the others lapse when the
week ends. One extra trip per week can be unlocked by a verified rewarded-ad callback (ad_offers.currency =
'scout_trip', no ledger posting); that path also needs the `ads_rewarded` flag, which stays off.

Each prospect row's id is the id the player will have, chosen before the prospect is shown, because batting
hand, bowling type (players generated columns, migration 0037) and home region are all derived from the id.
The private ceiling sits inside `prospect` and never leaves the server.

The old one-offer-per-28-days table (scout_offers, scout-v1) is kept read-only for history."""
from alembic import op

revision = "0051"
down_revision = "0050"

SQL_UP = r"""
create table scout_trips (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references clubs(id) on delete cascade,
  week_start date not null,
  kind text not null check (kind in ('weekly','ad')),
  policy_version text not null,
  criteria jsonb not null,
  fee_coins integer not null check (fee_coins >= 0),
  sign_price_lakh integer not null check (sign_price_lakh >= 0),
  journal_tx_id uuid references journal_tx(id),
  ad_offer_id uuid references ad_offers(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  unique (club_id, week_start, kind),
  unique (ad_offer_id),
  check ((kind = 'ad') = (ad_offer_id is not null)),
  check (kind = 'weekly' or fee_coins = 0)
);

create table scout_prospects (
  id uuid primary key,
  trip_id uuid not null references scout_trips(id) on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  prospect jsonb not null,
  potential_low integer not null,
  potential_high integer not null,
  player_id uuid references players(id),
  journal_tx_id uuid references journal_tx(id),
  signed_at timestamptz,
  unique (trip_id, slot),
  check (potential_low <= potential_high),
  check ((player_id is null) = (signed_at is null))
);
-- at most one signing per trip, enforced by the database
create unique index scout_prospects_one_signed on scout_prospects (trip_id) where player_id is not null;

alter table ad_offers drop constraint ad_offers_currency_check;
alter table ad_offers add constraint ad_offers_currency_check check (currency in ('purse','coins','scout_trip'));
"""
SQL_DOWN = r"""
delete from ad_offers where currency = 'scout_trip';
alter table ad_offers drop constraint ad_offers_currency_check;
alter table ad_offers add constraint ad_offers_currency_check check (currency in ('purse','coins'));
drop table scout_prospects;
drop table scout_trips;
"""


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
