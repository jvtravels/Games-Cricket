"""Addressed league invitations: a season member invites an accepted friend. One row per
(season, invitee); a declined row can be re-sent, an accepted one cannot."""
from alembic import op

revision = "0036"
down_revision = "0035"

SQL_UP = r"""
create table league_invites (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references seasons(id) on delete cascade,
  from_club_id uuid not null references clubs(id) on delete cascade,
  to_club_id uuid not null references clubs(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (from_club_id <> to_club_id),
  check ((status = 'pending') = (responded_at is null)),
  unique (season_id, to_club_id)
);
create index league_invites_to_idx on league_invites (to_club_id) where status = 'pending';
"""
SQL_DOWN = "drop table league_invites;"


def upgrade() -> None:
    op.execute(SQL_UP)


def downgrade() -> None:
    op.execute(SQL_DOWN)
