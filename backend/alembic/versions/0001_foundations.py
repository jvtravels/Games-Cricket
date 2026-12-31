"""Foundations: accounts, clubs, ledger (double entry), request receipts, feature flags.

Invariants live in the database: balanced journal, non-negative club balances, immutable
journal, currency isolation (purse never touches coins), balances change only via journal.
"""
from alembic import op

revision = "0001"
down_revision = None

SQL_UP = r"""

create table accounts (
  id uuid primary key default gen_random_uuid(),
  auth_subject text unique,
  status text not null default 'onboarding'
    check (status in ('onboarding','active','suspended','deleting','deleted')),
  locale text not null default 'en',
  timezone text not null default 'Asia/Kolkata',
  policy_version text,
  policy_accepted_at timestamptz,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table clubs (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null unique references accounts(id) on delete restrict,
  name text not null check (char_length(name) between 2 and 32),
  name_normalized text not null unique,
  city text not null,
  roster_version bigint not null default 1,
  plan_version bigint not null default 1,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Ledger. purse = play money (integer lakh), coins = cosmetics only. Never mixed.
create table ledger_accounts (
  id uuid primary key default gen_random_uuid(),
  club_id uuid references clubs(id) on delete restrict,
  system_key text,
  currency text not null check (currency in ('purse','coins')),
  kind text not null check (kind in ('available','escrow','mint','burn')),
  balance bigint not null default 0,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  check ((club_id is null) <> (system_key is null)),
  check (club_id is null or kind in ('available','escrow')),
  check (system_key is null or kind in ('mint','burn')),
  check (club_id is null or balance >= 0),
  unique (id, currency)
);
create unique index ledger_accounts_club_uq on ledger_accounts (club_id, currency, kind)
  where club_id is not null;
create unique index ledger_accounts_system_uq on ledger_accounts (system_key, currency)
  where system_key is not null;

create table journal_tx (
  id uuid primary key default gen_random_uuid(),
  business_key text not null unique,
  currency text not null check (currency in ('purse','coins')),
  source text not null,
  ref text,
  reason text not null,
  actor text not null,
  metadata jsonb not null default '{}'::jsonb,
  effective_at timestamptz not null default now(),
  unique (id, currency)
);

create table journal_entries (
  id bigserial primary key,
  tx_id uuid not null,
  account_id uuid not null,
  currency text not null,
  delta bigint not null check (delta <> 0),
  foreign key (tx_id, currency) references journal_tx (id, currency),
  foreign key (account_id, currency) references ledger_accounts (id, currency)
);
create index journal_entries_account_idx on journal_entries (account_id, id);
create index journal_entries_tx_idx on journal_entries (tx_id);

-- balance changes only through journal entries
create function ledger_apply_entry() returns trigger language plpgsql as $$
begin
  update ledger_accounts set balance = balance + new.delta, version = version + 1
   where id = new.account_id;
  return new;
end $$;
create trigger journal_entries_apply after insert on journal_entries
  for each row execute function ledger_apply_entry();

create function ledger_guard_balance() returns trigger language plpgsql as $$
begin
  if new.balance is distinct from old.balance and pg_trigger_depth() < 2 then
    raise exception 'balance may only change through journal entries' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger ledger_accounts_guard before update on ledger_accounts
  for each row execute function ledger_guard_balance();

-- every transaction must sum to zero (checked at commit)
create function journal_check_balanced() returns trigger language plpgsql as $$
declare s bigint;
begin
  select coalesce(sum(delta),0) into s from journal_entries where tx_id = new.tx_id;
  if s <> 0 then
    raise exception 'journal transaction % is unbalanced (sum=%)', new.tx_id, s using errcode = '23514';
  end if;
  return null;
end $$;
create constraint trigger journal_entries_balanced after insert on journal_entries
  deferrable initially deferred for each row execute function journal_check_balanced();

-- journal is append-only
create function journal_immutable() returns trigger language plpgsql as $$
begin
  raise exception 'journal is immutable' using errcode = '42501';
end $$;
create trigger journal_tx_immutable before update or delete on journal_tx
  for each row execute function journal_immutable();
create trigger journal_entries_immutable before update or delete on journal_entries
  for each row execute function journal_immutable();
create trigger journal_tx_no_truncate before truncate on journal_tx
  for each statement execute function journal_immutable();
create trigger journal_entries_no_truncate before truncate on journal_entries
  for each statement execute function journal_immutable();

create table request_receipts (
  id uuid primary key default gen_random_uuid(),
  principal uuid not null,
  operation text not null,
  idempotency_key text not null,
  request_hash text not null,
  http_status integer not null,
  response jsonb not null,
  created_at timestamptz not null default now(),
  unique (principal, operation, idempotency_key)
);

create table feature_flags (
  name text primary key,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into feature_flags (name) values
  ('purchases'),('rewarded_ads'),('sponsors'),('vouchers'),('commentary_audio');
"""

SQL_DOWN = r"""
drop table feature_flags, request_receipts, journal_entries, journal_tx, ledger_accounts,
  clubs, accounts cascade;
drop function ledger_apply_entry, ledger_guard_balance, journal_check_balanced,
  journal_immutable cascade;
"""


def _script(sql: str) -> None:
    # psycopg3 refuses multi-statement text on the extended protocol; the raw cursor
    # without parameters uses the simple protocol.
    op.get_bind().connection.cursor().execute(sql)  # type: ignore[attr-defined]


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
