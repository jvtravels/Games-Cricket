"""Friends (flag friends, default off): club-to-club friend requests, and compare that shows aggregate
squad numbers only (no players, no money). One row per unordered pair."""
from alembic import op

revision = "0024"
down_revision = "0023"

SQL_UP = r"""
insert into feature_flags (name) values ('friends') on conflict do nothing;

create table friendships (
  id uuid primary key default gen_random_uuid(),
  requester_club_id uuid not null references clubs(id) on delete cascade,
  addressee_club_id uuid not null references clubs(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_club_id <> addressee_club_id)
);
create unique index friendships_pair_uq on friendships
  (least(requester_club_id, addressee_club_id), greatest(requester_club_id, addressee_club_id));
create index friendships_addressee_idx on friendships (addressee_club_id, status);
create index friendships_requester_idx on friendships (requester_club_id, status);
"""
SQL_DOWN = "drop table friendships; delete from feature_flags where name='friends';"


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
