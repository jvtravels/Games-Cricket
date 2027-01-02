"""Players: batting hand and bowling type, shown and filterable in the market (spec 4.4 "when enabled").

Display and search only. No match engine reads these columns, so match results are unchanged.
Both are stored generated columns derived from the player's permanent id, so every existing and future
player gets one the moment the row exists. No generator code changes, no randomness outside the
database, and the value never changes for a player. bowl_style also depends on role: specialist
batters and wicketkeepers have none (they do not bowl regularly).

Spread (out of 256 on an md5 byte): about 28% left-handed batters. Fast bowlers are 25% left-arm fast,
53% right-arm fast and 22% right-arm medium. Spinners are 35% off-spin, 31% leg-spin, 25% left-arm
orthodox and 9% left-arm wrist spin. All-rounders are 35% right-arm medium, 16% right-arm fast,
23% off-spin, 14% left-arm orthodox and 12% leg-spin.

Adding a stored generated column rewrites the players table once (it is small: squads plus the
system pool)."""
from alembic import op

revision = "0037"
down_revision = "0036"

_B0 = "get_byte(decode(md5(id::text), 'hex'), 0)"
_B1 = "get_byte(decode(md5(id::text), 'hex'), 1)"

SQL_UP = f"""
alter table players
  add column bat_hand text generated always as
    (case when {_B0} < 72 then 'left' else 'right' end) stored,
  add column bowl_style text generated always as (
    case role
      when 'Fast bowler' then case when {_B1} < 64 then 'left_arm_fast'
                                   when {_B1} < 200 then 'right_arm_fast' else 'right_arm_medium' end
      when 'Spinner' then case when {_B1} < 90 then 'off_spin' when {_B1} < 170 then 'leg_spin'
                               when {_B1} < 235 then 'left_arm_orthodox' else 'left_arm_wrist' end
      when 'All-rounder' then case when {_B1} < 90 then 'right_arm_medium' when {_B1} < 130 then 'right_arm_fast'
                                   when {_B1} < 190 then 'off_spin' when {_B1} < 225 then 'left_arm_orthodox'
                                   else 'leg_spin' end
    end) stored;
"""
SQL_DOWN = "alter table players drop column bowl_style, drop column bat_hand;"


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
