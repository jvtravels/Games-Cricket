"""Engine v8 (spec 16 Phase B). All additive; the flag `engine_v8` is default OFF.

- feature flag `engine_v8`: new matches start on engine v8 while it is on (in-flight matches keep their engine).
- leagues.impact_player: a league may play without the Impact Player (v8 only; the API refuses `false` while v8 is
  off, because older engines always allow the swap).
- matches.origin: the team snapshots, saved plans and pitch an automatically played match started from, so it can be
  replayed exactly (live matches already keep theirs in match_attempts.origin). Private like the seed: never in a DTO.
- club_tactics.super_over: the manager's saved Super Over picks (three batters and a bowler), used by v8 only."""
from alembic import op

revision = "0057"
down_revision = "0056"


def upgrade() -> None:
    op.execute("insert into feature_flags (name) values ('engine_v8') on conflict do nothing")
    op.execute("alter table leagues add column impact_player boolean not null default true")
    op.execute("alter table matches add column origin jsonb")
    op.execute("alter table club_tactics add column super_over jsonb")


def downgrade() -> None:
    op.execute("alter table club_tactics drop column super_over")
    op.execute("alter table matches drop column origin")
    op.execute("alter table leagues drop column impact_player")
    op.execute("delete from feature_flags where name = 'engine_v8'")
