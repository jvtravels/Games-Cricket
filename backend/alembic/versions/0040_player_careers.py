"""Player careers: per-match stats, career totals and bests, awards, milestones, honours, transfer detail
and the retirement date.

Every row is written by the server inside the transaction that records a match or completes a season,
so a career can never drift from the results that produced it. Nothing here changes how a match is
played: the engine, its weights and its golden tests are untouched.

Additive only. `player_history` gains nullable columns (metadata-only change); backfill fills them only
where the link is certain. Matches played before this migration kept no per-player data, so careers
count from this release onwards.

Rollback: downgrade drops the new tables and columns; no existing data is modified by the downgrade."""
from alembic import op

revision = "0040"
down_revision = "0037"  # becomes "0039" once 0038 (squad management) and 0039 (engine_v7 flag) land

SQL_UP = """
create table player_match_stats (
  fixture_id uuid not null references fixtures(id) on delete restrict,
  player_id uuid not null references players(id) on delete restrict,
  club_id uuid not null references clubs(id) on delete restrict,
  season_id uuid not null references seasons(id) on delete restrict,
  stage text not null,
  played_at timestamptz not null default now(),
  batted boolean not null default false,
  runs smallint not null default 0 check (runs >= 0),
  balls smallint not null default 0 check (balls >= 0),
  fours smallint not null default 0 check (fours >= 0),
  sixes smallint not null default 0 check (sixes >= 0),
  out boolean not null default false,
  dismissal text,
  bowl_balls smallint not null default 0 check (bowl_balls >= 0),
  bowl_runs smallint not null default 0 check (bowl_runs >= 0),
  wickets smallint not null default 0 check (wickets between 0 and 10),
  won boolean not null default false,
  potm boolean not null default false,
  primary key (fixture_id, player_id)
);
create index player_match_stats_player_idx on player_match_stats (player_id, played_at desc);
create index player_match_stats_season_idx on player_match_stats (season_id);
create unique index player_match_stats_one_potm on player_match_stats (fixture_id) where potm;

create table player_careers (
  player_id uuid primary key references players(id) on delete restrict,
  matches integer not null default 0 check (matches >= 0),
  innings integer not null default 0 check (innings >= 0),
  not_outs integer not null default 0 check (not_outs >= 0),
  runs integer not null default 0 check (runs >= 0),
  balls integer not null default 0 check (balls >= 0),
  fours integer not null default 0 check (fours >= 0),
  sixes integer not null default 0 check (sixes >= 0),
  fifties integer not null default 0 check (fifties >= 0),
  hundreds integer not null default 0 check (hundreds >= 0),
  high_score smallint,
  high_score_not_out boolean not null default false,
  high_score_fixture_id uuid references fixtures(id),
  bowl_balls integer not null default 0 check (bowl_balls >= 0),
  bowl_runs integer not null default 0 check (bowl_runs >= 0),
  wickets integer not null default 0 check (wickets >= 0),
  best_wickets smallint,
  best_runs smallint,
  best_fixture_id uuid references fixtures(id),
  potm integer not null default 0 check (potm >= 0),
  titles integer not null default 0 check (titles >= 0),
  updated_at timestamptz not null default now(),
  check (not_outs <= innings and innings <= matches)
);

create table player_awards (
  id bigserial primary key,
  player_id uuid not null references players(id) on delete restrict,
  club_id uuid references clubs(id) on delete restrict,
  kind text not null check (kind in ('potm','season_most_runs','season_most_wickets','season_player')),
  fixture_id uuid references fixtures(id) on delete restrict,
  season_id uuid not null references seasons(id) on delete restrict,
  value integer not null,
  policy_version text not null,
  created_at timestamptz not null default now(),
  check ((kind = 'potm') = (fixture_id is not null))
);
create unique index player_awards_one_potm on player_awards (fixture_id) where kind = 'potm';
create unique index player_awards_one_season on player_awards (season_id, kind) where kind <> 'potm';
create index player_awards_player_idx on player_awards (player_id, created_at desc);

create table player_milestones (
  player_id uuid not null references players(id) on delete restrict,
  kind text not null,
  fixture_id uuid references fixtures(id) on delete restrict,
  club_id uuid references clubs(id) on delete restrict,
  reached_at timestamptz not null default now(),
  primary key (player_id, kind)
);

create table player_titles (
  player_id uuid not null references players(id) on delete restrict,
  season_id uuid not null references seasons(id) on delete restrict,
  club_id uuid not null references clubs(id) on delete restrict,
  rule_version text not null,
  created_at timestamptz not null default now(),
  primary key (player_id, season_id)
);

alter table player_history
  add column from_club_id uuid references clubs(id) on delete restrict,
  add column to_club_id uuid references clubs(id) on delete restrict,
  add column price_lakh integer check (price_lakh is null or price_lakh >= 0),
  add column ref_kind text check (ref_kind is null or ref_kind in ('auction','trade')),
  add column ref_id uuid;

alter table players add column retired_at timestamptz;
-- Global ageing calendar (aging-calendar-v1): every player ages at the same game-year boundary, 364 days long,
-- counted from 2026-12-28 00:00 UTC. age_year is the last game year the player was aged into; NULL means the year
-- the player was created in. Players that exist now start in the current year, so nobody ages at deploy time.
alter table players add column age_year integer;
update players set age_year = floor(extract(epoch from now() - timestamptz '2026-12-28 00:00:00+00') / (364 * 86400.0))::int
  where status <> 'retired';
create index players_retired_idx on players (retired_at desc, id) where status = 'retired';

-- Backfill only what is certain.
update player_history set to_club_id = club_id
  where reason in ('starter','academy_cover') and club_id is not null;
update player_history set from_club_id = club_id
  where reason in ('release','age_retirement') and club_id is not null;
update player_history h set to_club_id = h.club_id, from_club_id = a.seller_club_id,
       price_lakh = a.current_price_lakh, ref_kind = 'auction', ref_id = a.id
  from auctions a
  where h.reason = 'auction' and a.player_id = h.player_id and a.status = 'sold'
    and a.leading_club_id = h.club_id
    and (select count(*) from auctions a2 where a2.player_id = h.player_id and a2.status = 'sold'
         and a2.leading_club_id = h.club_id) = 1
    and (select count(*) from player_history h2 where h2.player_id = h.player_id and h2.reason = 'auction'
         and h2.club_id = h.club_id) = 1;
update player_history h set to_club_id = h.club_id,
       from_club_id = case when i.side = 'give' then o.proposer_club_id else o.recipient_club_id end,
       ref_kind = 'trade', ref_id = o.id
  from trade_items i join trade_offers o on o.id = i.offer_id and o.status = 'accepted'
  where h.reason = 'trade' and i.player_id = h.player_id
    and h.club_id = case when i.side = 'give' then o.recipient_club_id else o.proposer_club_id end
    and (select count(*) from trade_items i2 join trade_offers o2 on o2.id = i2.offer_id and o2.status = 'accepted'
         where i2.player_id = h.player_id) = 1;
update players p set retired_at = (select max(effective_at) from player_history h
                                   where h.player_id = p.id and h.to_status = 'retired')
  where p.status = 'retired';
"""

SQL_DOWN = """
drop index if exists players_retired_idx;
alter table players drop column retired_at, drop column age_year;
alter table player_history drop column from_club_id, drop column to_club_id, drop column price_lakh,
  drop column ref_kind, drop column ref_id;
drop table player_titles, player_milestones, player_awards, player_careers, player_match_stats;
"""


def upgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_UP)  # type: ignore[attr-defined]


def downgrade() -> None:
    op.get_bind().connection.cursor().execute(SQL_DOWN)  # type: ignore[attr-defined]
