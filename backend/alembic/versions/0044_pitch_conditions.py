"""Pitch and match conditions: a fixture's pitch is assigned by the server once, before kick-off, and published to
both managers at the same time.

- `fixtures.pitch` (nullable): null means "not assigned yet", and the engine then draws its own pitch at
  kick-off exactly as before. Once set it can never change or be cleared (trigger), so both managers always read
  the pitch the match is played on.
- `matches.pitch` (nullable): the pitch a recorded match was played on, for history. Older rows stay null.
- flag `pitch_reports`, default OFF: when on, the server assigns pitches to upcoming fixtures, balanced per club
  across competitions.

Nothing here changes how a ball is simulated: engine weights, the toss rule and all random streams are untouched
(golden tests pin that an assigned pitch plays identically to the engine drawing that pitch).

Additive only. Rollback: downgrade drops the trigger, the columns and the flag; no other data is touched."""
from alembic import op

revision = "0044"
down_revision = "0043"

SQL_UP = """
alter table fixtures add column pitch text check (pitch in ('balanced','pace','spin'));
alter table matches add column pitch text check (pitch in ('balanced','pace','spin'));

create function fixtures_pitch_immutable() returns trigger language plpgsql as $$
begin
  if old.pitch is not null and new.pitch is distinct from old.pitch then
    raise exception 'fixture pitch is immutable once assigned' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger fixtures_pitch_immutable before update of pitch on fixtures
  for each row execute function fixtures_pitch_immutable();

insert into feature_flags (name) values ('pitch_reports') on conflict do nothing;
"""

SQL_DOWN = """
delete from feature_flags where name='pitch_reports';
drop trigger if exists fixtures_pitch_immutable on fixtures;
drop function if exists fixtures_pitch_immutable();
alter table matches drop column if exists pitch;
alter table fixtures drop column if exists pitch;
"""


def upgrade() -> None:
    op.execute(SQL_UP)


def downgrade() -> None:
    op.execute(SQL_DOWN)
