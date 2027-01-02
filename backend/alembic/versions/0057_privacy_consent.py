"""Privacy and consent (policy consent-v1, docs/ADR/0012-privacy-and-consent.md).

- `accounts.policy_version` / `policy_accepted_at` (present since 0001, never written until now): the Terms of Play
  and Privacy Notice version the player accepted, and when (database clock). Both set together or not at all.
- `accounts.adult_confirmed_at` (timestamptz, nullable): the player confirmed they are 18 or older. A self
  declaration, like the 13+ tick; nothing else is stored (no birth date, no age). Once set it cannot be cleared by
  the app, so the record is what the player said at the time (support can handle mistakes).
- `accounts.personalized_ads` (boolean, default false): the player's choice to allow personalised ads. Only an
  adult may turn it on (check). Off for everyone by default.
- `consent_events`: an append-only record of each choice (what, which version, when) so consent can be shown.
  Rows cannot be changed; they are deleted only with the account at the end of the deletion grace period.

Additive only. Rollback: downgrade to 0056 drops the table, the triggers, the checks and the two new columns; the values
written to policy_version and policy_accepted_at stay (the columns predate this migration)."""
from alembic import op

revision = "0057"
down_revision = "0056"

SQL_UP = """
alter table accounts add constraint accounts_policy_pair
  check ((policy_version is null) = (policy_accepted_at is null)) not valid;
alter table accounts validate constraint accounts_policy_pair;
alter table accounts add constraint accounts_policy_version_len
  check (policy_version is null or length(policy_version) between 1 and 64);

alter table accounts add column adult_confirmed_at timestamptz;
alter table accounts add column personalized_ads boolean not null default false;
alter table accounts add constraint accounts_personalized_ads_adult
  check (not personalized_ads or adult_confirmed_at is not null);

create function accounts_adult_confirmation_immutable() returns trigger language plpgsql as $$
begin
  if old.adult_confirmed_at is not null and new.adult_confirmed_at is distinct from old.adult_confirmed_at then
    raise exception 'adult confirmation is immutable once recorded' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger accounts_adult_confirmation_immutable before update of adult_confirmed_at on accounts
  for each row execute function accounts_adult_confirmation_immutable();

create table consent_events (
  id bigserial primary key,
  account_id uuid not null references accounts(id) on delete cascade,
  kind text not null check (kind in ('legal_accepted','adult_confirmed','personalized_ads_on','personalized_ads_off')),
  version text not null check (length(version) between 1 and 64),
  at timestamptz not null default now()
);
create index consent_events_account on consent_events (account_id, at);

create function consent_events_append_only() returns trigger language plpgsql as $$
begin
  raise exception 'consent_events is append-only' using errcode = 'check_violation';
end $$;
create trigger consent_events_append_only before update on consent_events
  for each row execute function consent_events_append_only();
"""

SQL_DOWN = """
drop table if exists consent_events;
drop function if exists consent_events_append_only();
drop trigger if exists accounts_adult_confirmation_immutable on accounts;
drop function if exists accounts_adult_confirmation_immutable();
alter table accounts drop constraint if exists accounts_personalized_ads_adult;
alter table accounts drop column if exists personalized_ads;
alter table accounts drop column if exists adult_confirmed_at;
alter table accounts drop constraint if exists accounts_policy_version_len;
alter table accounts drop constraint if exists accounts_policy_pair;
"""


def upgrade() -> None:
    op.execute(SQL_UP)


def downgrade() -> None:
    op.execute(SQL_DOWN)
