"""Skill history: record skill changes that do not come from training.

Training already writes one training_events row per session (skill before and after). Ageing lowered skills
without recording the values, so a player's skill history had gaps. player_attribute_changes holds one row per
skill that ageing changed, written in the same transaction as the change. Changes from before this migration
are not reconstructed. Additive only.
"""
from alembic import op

revision = "0042"
down_revision = "0041"

SQL_UP = """
create table player_attribute_changes (
  id bigserial primary key,
  player_id uuid not null references players(id) on delete restrict,
  club_id uuid references clubs(id) on delete restrict,   -- owner at the time; null for pool players
  source text not null check (source in ('ageing')),
  skill text not null check (skill in ('batting','bowling','fielding','pace_handling','spin_handling','power',
                                       'accuracy','composure')),
  skill_before smallint not null,
  skill_after smallint not null,
  created_at timestamptz not null default now(),
  check (skill_after <> skill_before)
);
create index player_attribute_changes_player_idx on player_attribute_changes (player_id, created_at desc);
"""

SQL_DOWN = """
drop table if exists player_attribute_changes;
"""


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
