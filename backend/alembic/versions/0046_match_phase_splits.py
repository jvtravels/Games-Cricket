"""Opposition analysis: per-match team splits by phase (overs 1-6, 7-15, 16-20) and by bowling kind (pace, spin).

One row per (fixture, batting club, phase, bowling kind), written by the server inside the transaction that
records a result, from the ball events the engine already produced. Nothing about how a match is played
changes. Rows hold completed-match facts only: no seed, no line-up, no plan, no player attributes.

Matches played before this migration kept no ball events, so splits count from this release onwards.

Rollback: downgrade drops the table; no existing data is modified."""

from alembic import op

revision = "0046"
down_revision = "0045"

SQL_UP = """
create table match_phase_splits (
  fixture_id uuid not null references fixtures(id) on delete restrict,
  club_id uuid not null references clubs(id) on delete restrict,
  opponent_club_id uuid not null references clubs(id) on delete restrict,
  season_id uuid not null references seasons(id) on delete restrict,
  played_at timestamptz not null default now(),
  phase text not null check (phase in ('powerplay','middle','death')),
  vs_kind text not null check (vs_kind in ('pace','spin','unknown')),
  balls smallint not null default 0 check (balls between 0 and 120),
  runs smallint not null default 0 check (runs >= 0),
  wickets smallint not null default 0 check (wickets between 0 and 10),
  boundaries smallint not null default 0 check (boundaries >= 0),
  dots smallint not null default 0 check (dots >= 0),
  primary key (fixture_id, club_id, phase, vs_kind),
  check (club_id <> opponent_club_id)
);
create index match_phase_splits_club_idx on match_phase_splits (club_id, played_at desc);
create index match_phase_splits_opp_idx on match_phase_splits (opponent_club_id, played_at desc);
"""

SQL_DOWN = "drop table match_phase_splits;"


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
