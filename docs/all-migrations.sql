-- Boundary: every migration's SQL in order (generated from backend/alembic/versions).
-- Prefer `alembic upgrade head`; it also records the version. Staging is already at 0021.
-- To apply only what is missing on staging, run the sections for 0022 and 0023 and then:
--   update alembic_version set version_num='0023';

-- ===== 0001_foundations.py (revision 0001) =====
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

-- ===== 0002_jobs_outbox.py (revision 0002) =====
create table jobs (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  ref text,
  payload jsonb not null default '{}'::jsonb,
  dedupe_key text not null unique,
  priority integer not null default 0,
  run_at timestamptz not null default now(),
  status text not null default 'queued' check (status in ('queued','running','done','dead')),
  lease_token uuid,
  lease_until timestamptz,
  tries integer not null default 0,
  last_error text,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'running') = (lease_token is not null))
);
create index jobs_runnable_idx on jobs (priority desc, run_at) where status in ('queued','running');

create table outbox (
  id uuid primary key default gen_random_uuid(),
  topic text not null,
  seq bigint not null,
  kind text not null,
  resource_id text,
  payload jsonb not null,
  state text not null default 'pending' check (state in ('pending','sending','sent')),
  lease_token uuid,
  lease_until timestamptz,
  tries integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (topic, seq)
);
create index outbox_dispatch_idx on outbox (next_attempt_at) where state <> 'sent';

create table worker_heartbeats (
  worker_id text primary key,
  beat_at timestamptz not null default now()
);

-- ===== 0003_players_lineup.py (revision 0003) =====
create table club_secrets (
  club_id uuid primary key references clubs(id) on delete restrict,
  starter_seed bigint not null,
  engine_version text not null default 'v3'
);
revoke all on club_secrets from public;

create table players (
  id uuid primary key default gen_random_uuid(),
  club_id uuid references clubs(id) on delete restrict,
  status text not null default 'owned'
    check (status in ('owned','system_pool','retired','released')),
  name text not null,
  role text not null check (role in ('Opener','Anchor','Middle order','Finisher','Wicketkeeper',
                                     'All-rounder','Fast bowler','Spinner')),
  batting smallint not null check (batting between 0 and 99),
  bowling smallint not null check (bowling between 0 and 99),
  fielding smallint not null check (fielding between 0 and 99),
  pace_handling smallint not null check (pace_handling between 0 and 99),
  spin_handling smallint not null check (spin_handling between 0 and 99),
  power smallint not null check (power between 0 and 99),
  accuracy smallint not null check (accuracy between 0 and 99),
  composure smallint not null check (composure between 0 and 99),
  form smallint not null default 0,
  rating smallint not null check (rating between 0 and 99),
  potential smallint not null check (potential between 0 and 99),
  age smallint not null check (age between 15 and 50),
  retire_age smallint not null,           -- private, never in a DTO
  growth smallint not null default 0,
  last_training_week integer,
  last_age_cycle integer,
  nontradable boolean not null default false,
  starter_lock_until timestamptz,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'owned') = (club_id is not null))
);
create index players_club_status_role_idx on players (club_id, status, role);

create table player_history (
  id bigserial primary key,
  player_id uuid not null references players(id) on delete restrict,
  club_id uuid references clubs(id) on delete restrict,
  from_status text,
  to_status text not null,
  reason text not null,
  effective_at timestamptz not null default now()
);
create index player_history_player_idx on player_history (player_id, id);

create table lineup_members (
  club_id uuid not null references clubs(id) on delete restrict,
  player_id uuid not null references players(id) on delete restrict,
  kind text not null check (kind in ('XI','bench')),
  ordinal smallint not null check (ordinal between 1 and 11),
  primary key (club_id, player_id),
  unique (club_id, kind, ordinal),
  check (kind = 'XI' or ordinal <= 5)
);

-- ===== 0004_training.py (revision 0004) =====
alter table players add column growth_cycle integer;

create table training_xp (
  player_id uuid not null references players(id) on delete restrict,
  skill text not null check (skill in ('batting','bowling','fielding','power','accuracy',
                                        'spin_handling','pace_handling','composure')),
  xp integer not null check (xp >= 0),
  primary key (player_id, skill)
);

create table training_events (
  id bigserial primary key,
  player_id uuid not null references players(id) on delete restrict,
  club_id uuid not null references clubs(id) on delete restrict,
  week integer not null,
  skill text not null,
  xp_gained integer not null check (xp_gained >= 0),
  skill_before smallint not null,
  skill_after smallint not null,
  created_at timestamptz not null default now(),
  unique (player_id, week),                 -- one accepted session per player per week, ever
  check (skill_after >= skill_before)
);
create index training_events_club_idx on training_events (club_id, week);

-- ===== 0005_auctions.py (revision 0005) =====
create sequence bid_seq;

create table auctions (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references players(id) on delete restrict,
  seller_club_id uuid references clubs(id) on delete restrict,   -- null = system lot
  kind text not null default 'peer' check (kind in ('peer','system')),
  reserve_lakh integer not null check (reserve_lakh between 10 and 10000),
  status text not null default 'open' check (status in ('open','pending','sold','expired','cancelled')),
  current_price_lakh integer not null check (current_price_lakh >= reserve_lakh),
  leading_club_id uuid references clubs(id) on delete restrict,
  original_end_at timestamptz not null,
  end_at timestamptz not null,
  pending_until timestamptz,
  bid_count integer not null default 0 check (bid_count >= 0),
  revision bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'system') = (seller_club_id is null)),
  check (end_at >= original_end_at),
  check (end_at <= original_end_at + interval '120 seconds'),   -- anti-snipe cap
  check ((leading_club_id is null) = (bid_count = 0)),
  check (leading_club_id is null or leading_club_id is distinct from seller_club_id)
);
create unique index auctions_one_live_per_player on auctions (player_id)
  where status in ('open','pending');
create index auctions_status_end_idx on auctions (status, end_at);
create index auctions_seller_idx on auctions (seller_club_id, status);

create table bid_maxima (
  auction_id uuid not null references auctions(id) on delete restrict,
  bidder_club_id uuid not null references clubs(id) on delete restrict,
  max_lakh integer not null check (max_lakh between 1 and 1000000),
  seq bigint not null,
  updated_at timestamptz not null default now(),
  primary key (auction_id, bidder_club_id)
);
create index bid_maxima_bidder_idx on bid_maxima (bidder_club_id);

create table reservations (
  id uuid primary key default gen_random_uuid(),
  auction_id uuid not null unique references auctions(id) on delete restrict,
  club_id uuid not null references clubs(id) on delete restrict,
  max_lakh integer not null check (max_lakh > 0),
  status text not null default 'active' check (status in ('active','released','settled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reservations_club_active_idx on reservations (club_id) where status = 'active';

create table bid_history (
  id bigserial primary key,
  auction_id uuid not null references auctions(id) on delete restrict,
  bidder_club_id uuid not null references clubs(id) on delete restrict,
  seq bigint not null unique,
  max_lakh integer not null,            -- private; never in a public DTO
  price_after_lakh integer not null,
  leader_after_club_id uuid not null references clubs(id) on delete restrict,
  extended boolean not null default false,
  created_at timestamptz not null default now()
);
create index bid_history_auction_idx on bid_history (auction_id, id);

create function bid_history_immutable() returns trigger language plpgsql as $$
begin raise exception 'bid_history is append-only'; end $$;
create trigger bid_history_no_change before update or delete on bid_history
  for each row execute function bid_history_immutable();
create trigger bid_history_no_truncate before truncate on bid_history
  for each statement execute function bid_history_immutable();

-- ===== 0006_buy_now_system_lots.py (revision 0006) =====
alter table auctions add column buy_now_lakh integer
  check (buy_now_lakh is null or (buy_now_lakh > reserve_lakh and buy_now_lakh <= 20000));
alter table auctions add constraint auctions_no_buy_now_on_system
  check (kind = 'peer' or buy_now_lakh is null);

create table market_cycles (
  week integer primary key,                 -- UTC week index (Monday start), same as training
  quota integer not null check (quota >= 0),
  issued integer not null default 0 check (issued >= 0),
  policy_version text not null,
  updated_at timestamptz not null default now()
);
create index players_pool_idx on players (created_at) where status = 'system_pool';

-- ===== 0007_trades.py (revision 0007) =====
create table trade_offers (
  id uuid primary key,
  proposer_club_id uuid not null references clubs(id),
  recipient_club_id uuid not null references clubs(id),
  status text not null default 'open'
    check (status in ('open','accepted','declined','cancelled','expired','countered')),
  topup_lakh integer not null default 0 check (topup_lakh between 0 and 1500),
  fee_lakh integer not null default 0 check (fee_lakh >= 0),
  counter_of uuid references trade_offers(id),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  check (proposer_club_id <> recipient_club_id)
);
create index trade_offers_recipient_idx on trade_offers (recipient_club_id, created_at desc);
create index trade_offers_proposer_idx on trade_offers (proposer_club_id, created_at desc);
create index trade_offers_open_expiry_idx on trade_offers (expires_at) where status = 'open';

create table trade_items (
  offer_id uuid not null references trade_offers(id),
  player_id uuid not null references players(id),
  side text not null check (side in ('give','get')),  -- give: proposer's player, get: recipient's
  open boolean not null default true,
  primary key (offer_id, player_id)
);
-- a player can sit in only one open offer
create unique index trade_items_one_open_per_player on trade_items (player_id) where open;

create table trade_receipts (
  offer_id uuid primary key references trade_offers(id),
  proposer_club_id uuid not null,
  recipient_club_id uuid not null,
  give_player_ids uuid[] not null,
  get_player_ids uuid[] not null,
  topup_lakh integer not null,
  fee_lakh integer not null,
  created_at timestamptz not null default now()
);
create function trade_receipts_immutable() returns trigger language plpgsql as $$
begin raise exception 'trade_receipts is append-only'; end $$;
create trigger trade_receipts_no_change before update or delete on trade_receipts
  for each row execute function trade_receipts_immutable();
create trigger trade_receipts_no_truncate before truncate on trade_receipts
  for each statement execute function trade_receipts_immutable();

-- ===== 0008_rate_limits.py (revision 0008) =====
create table rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, window_start)
);

-- ===== 0009_leagues.py (revision 0009) =====
create table leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 40),
  commissioner_club_id uuid not null references clubs(id),
  visibility text not null check (visibility in ('public','private')),
  created_at timestamptz not null default now()
);

create table seasons (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references leagues(id),
  number integer not null check (number >= 1),
  status text not null default 'recruiting'
    check (status in ('recruiting','active','playoffs','completed','cancelled')),
  capacity integer not null check (capacity in (4,6,8,10)),
  frequency integer not null default 3 check (frequency in (1,2,3,7)),
  timezone text not null,
  start_minute integer not null check (start_minute between 0 and 1439),
  invite_hash text,
  invite_expires_at timestamptz,
  recruiting_deadline timestamptz not null,
  starts_at timestamptz,            -- set when the last seat fills; start at least 10 minutes later
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (league_id, number)
);
-- only one live season per league
create unique index seasons_one_live_per_league on seasons (league_id)
  where status in ('recruiting','active','playoffs');
create unique index seasons_invite_hash_idx on seasons (invite_hash) where invite_hash is not null;
create index seasons_discover_idx on seasons (created_at desc) where status = 'recruiting';

create table season_members (
  season_id uuid not null references seasons(id),
  club_id uuid not null references clubs(id),
  joined_at timestamptz not null default clock_timestamp(),
  primary key (season_id, club_id)
);
create index season_members_club_idx on season_members (club_id);

-- Capacity and the 3-concurrent-seasons cap are enforced by the database. Each trigger takes a
-- row lock first (season / club) so concurrent inserts serialise and see each other's rows.
create function season_members_guard() returns trigger language plpgsql as $$
declare cap integer; st text; n integer;
begin
  select capacity, status into cap, st from seasons where id = new.season_id for update;
  if st <> 'recruiting' then raise exception 'season_not_recruiting' using errcode = 'P0001'; end if;
  select count(*) into n from season_members where season_id = new.season_id;
  if n >= cap then raise exception 'season_full' using errcode = 'P0001'; end if;
  perform 1 from clubs where id = new.club_id for update;
  select count(*) into n from season_members m join seasons s on s.id = m.season_id
    where m.club_id = new.club_id and s.status in ('recruiting','active','playoffs');
  if n >= 3 then raise exception 'club_season_cap' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger season_members_guard_ins before insert on season_members
  for each row execute function season_members_guard();

-- ===== 0010_fixtures.py (revision 0010) =====
create table fixtures (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references seasons(id),
  stage text not null default 'league' check (stage in ('league','semi','final')),
  round integer not null check (round >= 1),
  home_club_id uuid not null references clubs(id),
  away_club_id uuid not null references clubs(id),
  scheduled_at timestamptz not null,
  status text not null default 'scheduled'
    check (status in ('scheduled','live','completed','no_contest','cancelled')),
  created_at timestamptz not null default now(),
  check (home_club_id <> away_club_id)
);
create unique index fixtures_league_pair on fixtures (season_id, least(home_club_id, away_club_id),
  greatest(home_club_id, away_club_id)) where stage = 'league';
create index fixtures_season_idx on fixtures (season_id, scheduled_at);

-- one row per (fixture, club): a club cannot hold two fixtures in the same 30-minute slot across
-- ALL seasons, and cannot be in two live fixtures.
create table fixture_clubs (
  fixture_id uuid not null references fixtures(id) on delete cascade,
  club_id uuid not null references clubs(id),
  slot_start timestamptz not null,
  live boolean not null default false,
  primary key (fixture_id, club_id),
  constraint fixture_clubs_slot_uniq unique (club_id, slot_start),
  check (slot_start = date_bin('30 minutes', slot_start, timestamptz '2000-01-01 00:00+00'))
);
create unique index fixture_clubs_one_live on fixture_clubs (club_id) where live;
create index fixture_clubs_club_idx on fixture_clubs (club_id, slot_start);

-- ===== 0011_matches_results.py (revision 0011) =====
create table matches (
  fixture_id uuid primary key references fixtures(id),
  engine_version text not null,
  seed text not null,                -- private: never in a DTO or log
  mode text not null check (mode in ('auto','live')),
  outcome text not null check (outcome in ('home','away','tie','no_contest')),
  winner_club_id uuid references clubs(id),
  reason text,
  home_runs integer not null default 0, home_wickets integer not null default 0,
  home_balls integer not null default 0,   -- balls for NRR (120 when all out)
  away_runs integer not null default 0, away_wickets integer not null default 0,
  away_balls integer not null default 0,
  created_at timestamptz not null default now(),
  check ((outcome in ('home','away')) = (winner_club_id is not null))
);
create function matches_immutable() returns trigger language plpgsql as $$
begin raise exception 'matches_immutable' using errcode = 'P0001'; end $$;
create trigger matches_no_update before update or delete on matches
  for each row execute function matches_immutable();

create table season_rewards (
  season_id uuid not null references seasons(id),
  club_id uuid not null references clubs(id),
  kind text not null check (kind in ('champion','runner_up','participation')),
  amount_lakh integer not null check (amount_lakh >= 0),
  paid boolean not null,
  reason text,
  created_at timestamptz not null default now(),
  primary key (season_id, club_id)
);
alter table seasons add column champion_club_id uuid references clubs(id);

-- ===== 0012_inbox_tactics.py (revision 0012) =====
create table inbox_cursor (
  club_id uuid primary key references clubs(id),
  last_read_seq bigint not null default 0 check (last_read_seq >= 0),
  updated_at timestamptz not null default now()
);
create table club_tactics (
  club_id uuid primary key references clubs(id),
  captain_id uuid references players(id),
  vice_id uuid references players(id),
  bat_plan text not null default 'adaptive' check (bat_plan in ('safe','balanced','attack','adaptive')),
  bowl_plan text not null default 'adaptive' check (bowl_plan in ('safe','balanced','attack','adaptive')),
  impact_plan text not null default 'manual' check (impact_plan in ('manual','auto')),
  version bigint not null default 1,
  updated_at timestamptz not null default now(),
  check (captain_id is null or vice_id is null or captain_id <> vice_id)
);
create index players_age_due_idx on players (status, created_at) where status in ('owned','system_pool');
create index outbox_club_topic_idx on outbox (topic, seq) where topic like 'club:%';

-- ===== 0013_privacy.py (revision 0013) =====
alter table accounts add column deletion_requested_at timestamptz;
alter table accounts add column deletion_purge_at timestamptz;
alter table accounts add constraint accounts_deletion_consistent
  check ((status = 'deleting') = (deletion_purge_at is not null) or status = 'deleted');
create index accounts_purge_due_idx on accounts (deletion_purge_at) where status = 'deleting';

-- ===== 0014_live_matches.py (revision 0014) =====
insert into feature_flags (name) values ('live_matches') on conflict do nothing;

create table match_attempts (
  fixture_id uuid primary key references fixtures(id),
  engine_version text not null,
  seed text not null,                        -- private: never in a DTO or log
  origin jsonb not null,                     -- both team snapshots, saved plans applied; private
  playoff boolean not null,
  status text not null default 'live' check (status in ('live','complete')),
  overs_done integer not null default 0 check (overs_done between 0 and 60),
  window_ends_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index match_attempts_due_idx on match_attempts (window_ends_at) where status = 'live';
-- the origin never changes after creation; only progress columns may move
create function match_attempts_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'match_attempts_immutable' using errcode = 'P0001'; end if;
  if new.fixture_id <> old.fixture_id or new.engine_version <> old.engine_version or new.seed <> old.seed
     or new.origin <> old.origin or new.playoff <> old.playoff or new.created_at <> old.created_at
     or new.overs_done < old.overs_done or (old.status = 'complete' and new.status <> 'complete') then
    raise exception 'match_attempts_immutable' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger match_attempts_guard before update or delete on match_attempts
  for each row execute function match_attempts_guard();

-- accepted commands, one row per revision; the last revision for an over wins
create table match_commands (
  id bigserial primary key,
  fixture_id uuid not null references fixtures(id),
  club_id uuid not null references clubs(id),
  over_no integer not null check (over_no between 0 and 59),
  revision integer not null check (revision >= 1),
  command jsonb not null,                    -- private to its club until the match is over
  created_at timestamptz not null default now(),
  unique (fixture_id, club_id, over_no, revision)
);
create table match_overs (
  fixture_id uuid not null references fixtures(id),
  over_no integer not null,
  innings integer not null,
  bowler_id text not null,
  outcomes jsonb not null,
  score text not null,
  created_at timestamptz not null default now(),
  primary key (fixture_id, over_no)
);
create function match_log_immutable() returns trigger language plpgsql as $$
begin raise exception 'match_log_immutable' using errcode = 'P0001'; end $$;
create trigger match_commands_no_change before update or delete on match_commands
  for each row execute function match_log_immutable();
create trigger match_overs_no_change before update or delete on match_overs
  for each row execute function match_log_immutable();

-- ===== 0015_match_toss.py (revision 0015) =====
create table match_tosses (
  fixture_id uuid primary key references fixtures(id),
  club_id uuid not null references clubs(id),
  choice text not null check (choice in ('bat','field')),
  created_at timestamptz not null default now()
);
create trigger match_tosses_no_change before update or delete on match_tosses
  for each row execute function match_log_immutable();

-- ===== 0016_engine_v4_flag.py (revision 0016) =====
insert into feature_flags (name) values ('engine_v4') on conflict do nothing;

-- ===== 0017_engine_v5_flag.py (revision 0017) =====
insert into feature_flags (name) values ('engine_v5') on conflict do nothing;

-- ===== 0018_rewarded_ads.py (revision 0018) =====
insert into feature_flags (name) values ('ads_rewarded') on conflict do nothing;

create table ad_offers (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references clubs(id) on delete restrict,
  currency text not null check (currency in ('purse','coins')),
  amount integer not null check (amount > 0),
  placement text not null,
  policy_version text not null,
  status text not null default 'issued' check (status in ('issued','granted','expired')),
  provider_txn text unique,
  journal_tx_id uuid references journal_tx(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  granted_at timestamptz,
  check ((status = 'granted') = (granted_at is not null))
);
-- at most one open offer per club
create unique index ad_offers_one_open on ad_offers (club_id) where status = 'issued';
create index ad_offers_club_granted on ad_offers (club_id, currency, granted_at) where status = 'granted';

-- ===== 0019_club_name_skeleton.py (revision 0019) =====
alter table clubs add column name_skeleton text;
-- then the migration fills name_skeleton for each existing club in Python (folded lowercase name; duplicates get a ~id suffix)
create unique index clubs_name_skeleton_uq on clubs (name_skeleton);

-- ===== 0020_purse_grant.py (revision 0020) =====
insert into feature_flags (name) values ('purse_grant') on conflict do nothing;

create table purse_grants (
  club_id uuid not null references clubs(id) on delete restrict,
  cycle_no integer not null check (cycle_no >= 0),
  amount_lakh integer not null check (amount_lakh > 0),
  policy_version text not null,
  journal_tx_id uuid not null references journal_tx(id),
  claimed_at timestamptz not null default now(),
  primary key (club_id, cycle_no)
);

-- ===== 0021_auth_erasures.py (revision 0021) =====
create table auth_erasures (
  account_id uuid primary key references accounts(id) on delete restrict,
  auth_subject text,
  created_at timestamptz not null default now(),
  attempts integer not null default 0,
  last_attempt_at timestamptz,
  erased_at timestamptz,
  check ((erased_at is null) = (auth_subject is not null))
);
create index auth_erasures_pending on auth_erasures (created_at) where erased_at is null;

-- ===== 0022_shop.py (revision 0022) =====
insert into feature_flags (name) values ('shop') on conflict do nothing;

create table shop_items (
  sku text primary key,
  kind text not null check (kind in ('crest','banner')),
  name text not null,
  price_coins integer not null check (price_coins >= 0),
  active boolean not null default true,
  sort integer not null default 0
);
create table club_items (
  club_id uuid not null references clubs(id) on delete restrict,
  sku text not null references shop_items(sku),
  journal_tx_id uuid references journal_tx(id),
  acquired_at timestamptz not null default now(),
  primary key (club_id, sku)
);
create table club_equipped (
  club_id uuid not null references clubs(id) on delete restrict,
  kind text not null check (kind in ('crest','banner')),
  sku text not null,
  primary key (club_id, kind),
  foreign key (club_id, sku) references club_items(club_id, sku)
);
insert into shop_items (sku,kind,name,price_coins,sort) values
 ('crest-saffron','crest','Saffron crest',60,1),
 ('crest-lagoon','crest','Lagoon crest',60,2),
 ('crest-plum','crest','Plum crest',80,3),
 ('crest-slate','crest','Slate crest',80,4),
 ('banner-stripes','banner','Pinstripe banner',100,5),
 ('banner-chevron','banner','Chevron banner',100,6),
 ('banner-floodlit','banner','Floodlit banner',120,7),
 ('banner-seam','banner','Seam banner',120,8);

-- ===== 0023_daily_reward.py (revision 0023) =====
insert into feature_flags (name) values ('daily_reward') on conflict do nothing;
create table daily_rewards (
  club_id uuid primary key references clubs(id) on delete restrict,
  last_day date not null,
  streak integer not null check (streak >= 1),
  policy_version text not null,
  updated_at timestamptz not null default now()
);

-- ===== 0024_friends =====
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

-- ===== 0025_receive_cap_flag =====
-- see migration file

-- ===== 0026_scouting =====
insert into feature_flags (name) values ('scouting') on conflict do nothing;

create table scout_offers (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references clubs(id) on delete cascade,
  cycle_no integer not null check (cycle_no >= 0),
  status text not null default 'offered' check (status in ('offered','accepted','declined')),
  policy_version text not null,
  price_lakh integer not null check (price_lakh >= 0),
  potential_low integer not null,
  potential_high integer not null,
  prospect jsonb not null,
  player_id uuid references players(id),
  journal_tx_id uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  responded_at timestamptz,
  unique (club_id, cycle_no),
  check (potential_low <= potential_high)
);

-- ===== 0027_platform_teams =====
alter table clubs add column is_platform boolean not null default false;
alter table seasons add column has_platform boolean not null default false;
create index clubs_platform_idx on clubs (id) where is_platform;

update clubs set is_platform = true
 where name like '% Hosts' and account_id in (select id from accounts where auth_subject is null);
update seasons s set has_platform = true
 where exists (select 1 from season_members m join clubs c on c.id = m.club_id
               where m.season_id = s.id and c.is_platform);

-- ===== 0028_staff_console =====
insert into feature_flags (name) values ('staff_console') on conflict do nothing;
create table staff_members (
  account_id uuid primary key references accounts(id),
  role text not null check (role in ('viewer')),
  created_at timestamptz not null default now()
);
create table staff_audit (
  id bigint generated always as identity primary key,
  account_id uuid not null references accounts(id),
  action text not null,
  at timestamptz not null default now()
);
create function staff_audit_immutable() returns trigger language plpgsql as
$$ begin raise exception 'staff_audit is append-only'; end $$;
create trigger staff_audit_no_change before update or delete on staff_audit
  for each row execute function staff_audit_immutable();

-- ===== 0029_engine_v6_flag =====
-- see migration file

-- ===== 0035_club_identity (after 0034) =====
alter table clubs
  add column crest text not null default 'shield',
  add column kit_primary text not null default 'cobalt',
  add column kit_secondary text not null default 'amber',
  add column kit_pattern text not null default 'solid',
  add column avatar text not null default 'avatar-1',
  add constraint clubs_kit_colours_differ check (kit_primary <> kit_secondary);

-- ===== 0036_league_invites =====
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
