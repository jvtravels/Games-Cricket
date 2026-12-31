"""Postgres job queue (leases + fencing), transactional outbox, worker heartbeat."""
from alembic import op

revision = "0002"
down_revision = "0001"

SQL_UP = r"""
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
"""

SQL_DOWN = "drop table worker_heartbeats, outbox, jobs;"


def _script(sql: str) -> None:
    op.get_bind().connection.cursor().execute(sql)  # type: ignore[attr-defined]


def upgrade() -> None:
    _script(SQL_UP)


def downgrade() -> None:
    _script(SQL_DOWN)
