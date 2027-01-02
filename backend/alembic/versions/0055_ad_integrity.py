"""Invalid ad traffic prevention (policy adint-v1; rewarded video stays behind flag ads_rewarded, default off).

- ad_offers.net_hash: a keyed hash of the network the offer was requested from (full IPv4 address or IPv6 /64).
  The address itself is never stored. Cleared after 30 days by the worker.
- ad_offers.test: whether the offer was for a test ad (anything outside production is test).
- ad_offers.integrity_version: the integrity policy the offer was checked against.
- accounts.ads_blocked: set and cleared only by a moderator (recorded in moderation_actions as ads_block and
  ads_unblock).
- ad_risk_events: append-only log of refused or suspicious ad activity for the staff console. Rows cannot be
  changed, and can only be deleted once older than 90 days (the retention sweep). No foreign keys, so the
  recorder's short transaction never waits on, or blocks, account purge.

Additive only. Rollback: downgrade drops the table, columns and kinds. Before a downgrade any ads_block or
ads_unblock moderation row must be handled, or the constraint restore fails (intended: no silent data loss)."""
from alembic import op

revision = "0055"
down_revision = "0054"

SQL_UP = r"""
alter table ad_offers add column net_hash text check (net_hash is null or net_hash ~ '^[0-9a-f]{32}$');
alter table ad_offers add column test boolean not null default true;
alter table ad_offers add column integrity_version text;
create index ad_offers_net_granted on ad_offers (net_hash, granted_at) where status = 'granted' and net_hash is not null;
create index ad_offers_granted_at on ad_offers (granted_at, currency) where status = 'granted';

alter table accounts add column ads_blocked boolean not null default false;

create table ad_risk_events (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('too_fast','network_cap','ceiling','blocked','staff_live',
                                     'txn_reused','offer_reused','cap_hit')),
  club_id uuid,
  account_id uuid,
  offer_id uuid,
  net_hash text check (net_hash is null or net_hash ~ '^[0-9a-f]{32}$'),
  detail text check (detail is null or char_length(detail) <= 200),
  policy_version text,
  at timestamptz not null default now()
);
create index ad_risk_events_at on ad_risk_events (at desc);
create index ad_risk_events_club on ad_risk_events (club_id, at desc);
create function ad_risk_events_guard() returns trigger language plpgsql as
$$ begin
  if tg_op = 'DELETE' and old.at < now() - interval '90 days' then return old; end if;
  raise exception 'ad_risk_events is append-only';
end $$;
create trigger ad_risk_events_no_change before update or delete on ad_risk_events
  for each row execute function ad_risk_events_guard();

alter table moderation_actions drop constraint moderation_actions_kind_check;
alter table moderation_actions add constraint moderation_actions_kind_check
  check (kind in ('club_rename','league_rename','league_unlist','suspend','unsuspend','ads_block','ads_unblock'));
alter table moderation_actions add constraint moderation_actions_ads_target
  check (kind not in ('ads_block','ads_unblock') or target_account_id is not null);
"""

SQL_DOWN = r"""
alter table moderation_actions drop constraint moderation_actions_ads_target;
alter table moderation_actions drop constraint moderation_actions_kind_check;
alter table moderation_actions add constraint moderation_actions_kind_check
  check (kind in ('club_rename','league_rename','league_unlist','suspend','unsuspend'));
drop table ad_risk_events;
drop function ad_risk_events_guard();
alter table accounts drop column ads_blocked;
drop index ad_offers_granted_at;
drop index ad_offers_net_granted;
alter table ad_offers drop column integrity_version;
alter table ad_offers drop column test;
alter table ad_offers drop column net_hash;
"""


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
