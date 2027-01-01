"""Young-talent scouting (flag scouting, default off): one offer per club per 28-day cycle. The offered
youth's exact ceiling stays server-private; the club sees a potential range. Accepting pays Purse through
the ledger (burn) and creates the player; declining or letting it expire costs nothing."""
from alembic import op

revision = "0026"
down_revision = "0025"

SQL_UP = r"""
insert into feature_flags (name) values ('scouting') on conflict do nothing;

create table scout_offers (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references clubs(id) on delete cascade,
  cycle_no integer not null check (cycle_no >= 0),
  status text not null default 'offered' check (status in ('offered','accepted','declined')),
  policy_version text not null,
  price_lakh integer not null check (price_lakh >= 0),
  potential_low integer not null,
  potential_high integer not null,
  prospect jsonb not null,
  player_id uuid references players(id),
  journal_tx_id uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  responded_at timestamptz,
  unique (club_id, cycle_no),
  check (potential_low <= potential_high)
);
"""
SQL_DOWN = "drop table scout_offers; delete from feature_flags where name='scouting';"


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
