"""Postgres job queue and transactional outbox (contract section 8).

Claim = short transaction (SKIP LOCKED is allowed here: it is queue claiming, not game
resources). Work and completion commit together; completion is fenced by the lease token so a
paused/stale worker cannot finish superseded work.
"""
import json
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, Engine, text

from app.db import lock_resources, run_in_transaction

LEASE_SECONDS = 60
MAX_TRIES = 8
BACKOFF_CAP = 300


class LeaseLost(Exception):
    """The lease was reclaimed or the job changed; abandon without committing effects."""


@dataclass(frozen=True)
class Job:
    id: UUID
    kind: str
    ref: str | None
    payload: dict[str, Any]
    lease_token: UUID
    tries: int


def backoff_seconds(tries: int) -> int:
    """1,2,4,8,16,32 ... capped at 5 minutes (jitter added at schedule time)."""
    return min(BACKOFF_CAP, 2 ** max(0, tries - 1))


def enqueue(conn: Connection, *, kind: str, dedupe_key: str, ref: str | None = None,
            payload: dict[str, Any] | None = None, run_in_seconds: float = 0,
            priority: int = 0) -> bool:
    """Call inside the domain transaction. Returns False if the dedupe key already exists."""
    r = conn.execute(
        text("insert into jobs (kind,ref,payload,dedupe_key,priority,run_at) values "
             "(:k,:r,cast(:p as jsonb),:d,:pr, now() + make_interval(secs => :s)) "
             "on conflict (dedupe_key) do nothing returning id"),
        {"k": kind, "r": ref, "p": json.dumps(payload or {}), "d": dedupe_key, "pr": priority,
         "s": run_in_seconds},
    ).first()
    return r is not None


def claim(conn: Connection, limit: int = 2) -> list[Job]:
    """A running job whose lease expired is reclaimed, unless it has used all its tries: then the worker
    most likely died while running it (crash, out of memory), so it goes to `dead` instead of killing
    the next worker too. `_fail` never runs in that case, so this is the only place the limit applies."""
    rows = conn.execute(
        text("""
        with due as (
          select id, (status = 'running' and tries >= :max) as spent from jobs
           where (status = 'queued' and run_at <= now())
              or (status = 'running' and lease_until < now())
           order by priority desc, run_at
           limit :n for update skip locked)
        update jobs j set
               status = case when due.spent then 'dead' else 'running' end,
               lease_token = case when due.spent then null else gen_random_uuid() end,
               lease_until = case when due.spent then null else now() + make_interval(secs => :lease) end,
               tries = case when due.spent then j.tries else j.tries + 1 end,
               last_error = case when due.spent then 'lease_expired' else j.last_error end,
               version = j.version + 1, updated_at = now()
          from due where j.id = due.id
        returning j.id, j.kind, j.ref, j.payload, j.lease_token, j.tries, j.status"""),
        {"n": limit, "lease": LEASE_SECONDS, "max": MAX_TRIES},
    ).all()
    return [Job(r.id, r.kind, r.ref, r.payload, r.lease_token, r.tries) for r in rows if r.status == "running"]


def heartbeat(conn: Connection, job: Job) -> None:
    n = conn.execute(
        text("update jobs set lease_until = now() + make_interval(secs => :l) "
             "where id=:i and lease_token=:t and status='running'"),
        {"l": LEASE_SECONDS, "i": job.id, "t": job.lease_token}).rowcount
    if n != 1:
        raise LeaseLost(str(job.id))


def _complete(conn: Connection, job: Job) -> None:
    n = conn.execute(
        text("update jobs set status='done', lease_token=null, lease_until=null, "
             "version=version+1, updated_at=now() where id=:i and lease_token=:t and status='running'"),
        {"i": job.id, "t": job.lease_token}).rowcount
    if n != 1:
        raise LeaseLost(str(job.id))  # raising rolls back the handler's effects too


def _fail(conn: Connection, job: Job, msg: str) -> None:
    # msg is the exception class name only: never store payload text, tokens or SQL
    dead = job.tries >= MAX_TRIES
    conn.execute(
        text("update jobs set status = case when :dead then 'dead' else 'queued' end, "
             "lease_token=null, lease_until=null, last_error=:e, version=version+1, updated_at=now(), "
             "run_at = now() + make_interval(secs => :b * (0.5 + random())) "
             "where id=:i and lease_token=:t and status='running'"),
        {"dead": dead, "e": msg, "b": backoff_seconds(job.tries), "i": job.id, "t": job.lease_token})


Handler = Callable[[Connection, Job], None]


def process(engine: Engine, job: Job, handlers: dict[str, Handler]) -> str:
    """Run one claimed job. Returns 'done' | 'failed' | 'lease_lost'."""
    try:
        def work(conn: Connection) -> None:
            handler = handlers.get(job.kind)
            if handler is None:
                raise KeyError(job.kind)
            handler(conn, job)
            _complete(conn, job)
        run_in_transaction(engine, work)
        return "done"
    except LeaseLost:
        return "lease_lost"
    except Exception as exc:  # noqa: BLE001  any handler failure is retried with backoff
        err_name = type(exc).__name__
        run_in_transaction(engine, lambda c: _fail(c, job, err_name))
        return "failed"


def run_once(engine: Engine, handlers: dict[str, Handler], limit: int = 2) -> dict[str, int]:
    jobs = run_in_transaction(engine, lambda c: claim(c, limit))
    out = {"done": 0, "failed": 0, "lease_lost": 0}
    for j in jobs:
        out[process(engine, j, handlers)] += 1
    return out


# ---------------------------------------------------------------- outbox

def outbox_add(conn: Connection, *, topic: str, kind: str, resource_id: str | None,
               payload: dict[str, Any]) -> UUID:
    """Write in the domain transaction. Per-topic monotonic seq under a topic lock."""
    lock_resources(conn, [("outbox", topic)])
    seq = conn.execute(text("select coalesce(max(seq),0)+1 from outbox where topic=:t"),
                       {"t": topic}).scalar_one()
    eid: UUID = conn.execute(
        text("insert into outbox (topic,seq,kind,resource_id,payload) "
             "values (:t,:s,:k,:r,cast(:p as jsonb)) returning id"),
        {"t": topic, "s": seq, "k": kind, "r": resource_id, "p": json.dumps(payload)}).scalar_one()
    return eid


@dataclass(frozen=True)
class OutboxEvent:
    id: UUID
    topic: str
    seq: int
    kind: str
    resource_id: str | None
    payload: dict[str, Any]
    lease_token: UUID


def outbox_claim(conn: Connection, limit: int = 20) -> list[OutboxEvent]:
    rows = conn.execute(
        text("""
        with due as (
          select id from outbox
           where state <> 'sent' and next_attempt_at <= now()
             and (state = 'pending' or lease_until < now())
           order by topic, seq limit :n for update skip locked)
        update outbox o set state='sending', lease_token=gen_random_uuid(),
               lease_until = now() + interval '30 seconds', tries = o.tries + 1
          from due where o.id = due.id
        returning o.id,o.topic,o.seq,o.kind,o.resource_id,o.payload,o.lease_token"""),
        {"n": limit}).all()
    return [OutboxEvent(r.id, r.topic, r.seq, r.kind, r.resource_id, r.payload, r.lease_token)
            for r in rows]


def outbox_dispatch(engine: Engine, send: Callable[[OutboxEvent], None], limit: int = 20) -> int:
    """At-least-once: the send runs outside any transaction; consumers dedupe on event id."""
    events = run_in_transaction(engine, lambda c: outbox_claim(c, limit))
    sent = 0
    for ev in events:
        try:
            send(ev)
        except Exception:  # noqa: BLE001
            run_in_transaction(engine, lambda c, ev=ev: c.execute(  # type: ignore[misc]
                text("update outbox set state='pending', lease_token=null, "
                     "next_attempt_at = now() + make_interval(secs => least(300, power(2, tries - 1))) "
                     "where id=:i and lease_token=:t"),
                {"i": ev.id, "t": ev.lease_token}))
            continue
        run_in_transaction(engine, lambda c, ev=ev: c.execute(  # type: ignore[misc]
            text("update outbox set state='sent', sent_at=now(), lease_token=null "
                 "where id=:i and lease_token=:t"), {"i": ev.id, "t": ev.lease_token}))
        sent += 1
    return sent
