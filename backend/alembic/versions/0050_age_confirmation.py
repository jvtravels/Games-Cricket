"""Minimum age 13+ (docs/RELEASE_GATES.md decision 4): the sign-up age confirmation is recorded server-side.

- `accounts.age_confirmed_at` (timestamptz, nullable): when the player confirmed they meet the minimum age,
  set from the database clock. Null means "not confirmed yet" (every account created before this migration).
- `accounts.age_policy` (text, nullable): which rule they confirmed, e.g. 'min-age-13-v1'.
- Both are set together or not at all (check), and once set neither can be cleared or changed (trigger, same
  pattern as 0044 fixtures.pitch), so the record is what the player agreed to at the time.

Nothing is stored except the fact and the time: no birth date, no age. Never exposed on public profiles.

down_revision is "0045" for now; the integrator re-points it to the real predecessor at merge.

Additive only. Rollback: downgrade drops the trigger, the function, the check and both columns; no other data is
touched (the confirmations recorded in between are lost)."""
from alembic import op

revision = "0050"
down_revision = "0048"

SQL_UP = """
alter table accounts add column age_confirmed_at timestamptz;
alter table accounts add column age_policy text check (age_policy is null or length(age_policy) between 1 and 64);
alter table accounts add constraint accounts_age_confirmation_pair
  check ((age_confirmed_at is null) = (age_policy is null));

create function accounts_age_confirmation_immutable() returns trigger language plpgsql as $$
begin
  if old.age_confirmed_at is not null and (new.age_confirmed_at is distinct from old.age_confirmed_at
                                           or new.age_policy is distinct from old.age_policy) then
    raise exception 'age confirmation is immutable once recorded' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger accounts_age_confirmation_immutable before update of age_confirmed_at, age_policy on accounts
  for each row execute function accounts_age_confirmation_immutable();
"""

SQL_DOWN = """
drop trigger if exists accounts_age_confirmation_immutable on accounts;
drop function if exists accounts_age_confirmation_immutable();
alter table accounts drop constraint if exists accounts_age_confirmation_pair;
alter table accounts drop column if exists age_policy;
alter table accounts drop column if exists age_confirmed_at;
"""


def upgrade() -> None:
    op.execute(SQL_UP)


def downgrade() -> None:
    op.execute(SQL_DOWN)
