import uuid
from concurrent.futures import ThreadPoolExecutor

from sqlalchemy import Connection, Engine, text

from app.db import run_in_transaction
from app.workers.queue import (
    MAX_TRIES,
    Job,
    backoff_seconds,
    claim,
    enqueue,
    heartbeat,
    outbox_add,
    outbox_dispatch,
    process,
    run_once,
)


def _clean(engine: Engine) -> str:
    tag = uuid.uuid4().hex[:8]
    with engine.begin() as c:
        c.execute(text("update jobs set status='done', lease_token=null, lease_until=null "
                       "where status in ('queued','running')"))
    return tag


def _job(engine: Engine, tag: str, n: int = 1) -> None:
    with engine.begin() as c:
        for i in range(n):
            enqueue(c, kind="t", dedupe_key=f"{tag}:{i}", ref=str(i))


def test_backoff_schedule() -> None:
    assert [backoff_seconds(i) for i in range(1, 10)] == [1, 2, 4, 8, 16, 32, 64, 128, 256]
    assert backoff_seconds(12) == 300


def test_dedupe_and_atomic_with_domain_tx(engine: Engine) -> None:
    tag = _clean(engine)
    with engine.begin() as c:
        assert enqueue(c, kind="t", dedupe_key=f"{tag}:a") is True
        assert enqueue(c, kind="t", dedupe_key=f"{tag}:a") is False
    try:
        with engine.begin() as c:
            enqueue(c, kind="t", dedupe_key=f"{tag}:rolled")
            raise RuntimeError("domain failure")
    except RuntimeError:
        pass
    with engine.begin() as c:
        assert c.execute(text("select count(*) from jobs where dedupe_key like :p"),
                         {"p": f"{tag}:%"}).scalar_one() == 1


def test_concurrent_claim_never_double_claims(engine: Engine) -> None:
    tag = _clean(engine)
    _job(engine, tag, 40)
    seen: list[uuid.UUID] = []

    def grab(_: int) -> list[uuid.UUID]:
        return [j.id for j in run_in_transaction(engine, lambda c: claim(c, 5))]

    with ThreadPoolExecutor(8) as ex:
        for ids in ex.map(grab, range(8)):
            seen += ids
    assert len(seen) == len(set(seen)) == 40


def test_fencing_stale_worker_cannot_complete_or_commit_effects(engine: Engine) -> None:
    tag = _clean(engine)
    _job(engine, tag)
    stale = run_in_transaction(engine, lambda c: claim(c, 1))[0]
    with engine.begin() as c:  # lease expires; another worker reclaims
        c.execute(text("update jobs set lease_until = now() - interval '1 second' where id=:i"),
                  {"i": stale.id})
    fresh = run_in_transaction(engine, lambda c: claim(c, 1))[0]
    assert fresh.id == stale.id and fresh.lease_token != stale.lease_token

    effects: list[str] = []

    def stale_handler(c: Connection, j: Job) -> None:
        c.execute(text("insert into worker_heartbeats (worker_id) values (:w)"),
                  {"w": f"effect-{tag}"})
        effects.append("ran")

    assert process(engine, stale, {"t": stale_handler}) == "lease_lost"
    with engine.begin() as c:  # the stale handler's DB effect was rolled back with it
        assert c.execute(text("select count(*) from worker_heartbeats where worker_id=:w"),
                         {"w": f"effect-{tag}"}).scalar_one() == 0
    assert process(engine, fresh, {"t": lambda c, j: None}) == "done"


def test_failure_retries_then_dead_letters(engine: Engine) -> None:
    tag = _clean(engine)
    _job(engine, tag)

    def boom(c: Connection, j: Job) -> None:
        raise ValueError("secret-token-123")

    for attempt in range(1, MAX_TRIES + 1):
        with engine.begin() as c:
            c.execute(text("update jobs set run_at = now() where dedupe_key like :p and status='queued'"),
                      {"p": f"{tag}:%"})
        assert run_once(engine, {"t": boom})["failed"] == 1, attempt
    with engine.begin() as c:
        row = c.execute(text("select status,tries,last_error from jobs where dedupe_key=:d"),
                        {"d": f"{tag}:0"}).one()
    assert (row.status, row.tries) == ("dead", MAX_TRIES)
    assert row.last_error == "ValueError"  # no message text persisted


def test_heartbeat_extends_and_detects_loss(engine: Engine) -> None:
    tag = _clean(engine)
    _job(engine, tag)
    j = run_in_transaction(engine, lambda c: claim(c, 1))[0]
    run_in_transaction(engine, lambda c: heartbeat(c, j))
    with engine.begin() as c:
        c.execute(text("update jobs set lease_until = now() - interval '1 s' where id=:i"), {"i": j.id})
    run_in_transaction(engine, lambda c: claim(c, 1))
    import pytest

    from app.workers.queue import LeaseLost
    with pytest.raises(LeaseLost):
        run_in_transaction(engine, lambda c: heartbeat(c, j))


def test_outbox_sequence_atomic_and_at_least_once(engine: Engine) -> None:
    topic = f"match:{uuid.uuid4().hex[:8]}"
    with engine.begin() as c:
        ids = [outbox_add(c, topic=topic, kind="score", resource_id="m", payload={"n": i})
               for i in range(3)]
    try:
        with engine.begin() as c:
            outbox_add(c, topic=topic, kind="score", resource_id="m", payload={"n": 99})
            raise RuntimeError
    except RuntimeError:
        pass
    with engine.begin() as c:
        seqs = [r.seq for r in c.execute(text("select seq from outbox where topic=:t order by seq"),
                                         {"t": topic})]
    assert seqs == [1, 2, 3]

    got: list[uuid.UUID] = []
    calls = {"n": 0}

    def flaky(ev) -> None:  # type: ignore[no-untyped-def]
        if ev.topic != topic:
            return
        calls["n"] += 1
        if calls["n"] == 1:
            raise ConnectionError("down")
        got.append(ev.id)

    def drain() -> None:
        # The DB is shared across tests and claims go in topic order, so other tests' events can come first.
        # Dispatch until none of THIS topic's events are due, not a fixed number of batches.
        for _ in range(2000):
            with engine.begin() as c:
                due = c.execute(text("select count(*) from outbox where topic=:t and state <> 'sent' "
                                     "and next_attempt_at <= now()"), {"t": topic}).scalar()
            if not due:
                break
            outbox_dispatch(engine, flaky)

    drain()  # first event fails, others sent
    with engine.begin() as c:  # make the retry due, then redeliver
        c.execute(text("update outbox set next_attempt_at = now() where topic=:t"), {"t": topic})
    drain()
    assert sorted(got) == sorted(ids)
    with engine.begin() as c:
        assert c.execute(text("select count(*) from outbox where topic=:t and state='sent'"),
                         {"t": topic}).scalar_one() == 3


def test_concurrent_outbox_writers_get_gapless_sequences(engine: Engine) -> None:
    topic = f"auction:{uuid.uuid4().hex[:8]}"

    def add(i: int) -> None:
        run_in_transaction(engine, lambda c: outbox_add(c, topic=topic, kind="bid",
                                                        resource_id="a", payload={"i": i}))

    with ThreadPoolExecutor(10) as ex:
        list(ex.map(add, range(30)))
    with engine.begin() as c:
        seqs = [r.seq for r in c.execute(text("select seq from outbox where topic=:t order by seq"),
                                         {"t": topic})]
    assert seqs == list(range(1, 31))
