"""A worker that stalls past its lease must not double-apply work: the next worker reclaims the job and the
stalled one's late completion is fenced by the lease token and rolled back."""
import uuid

from sqlalchemy import Connection, Engine, text

from app.db import run_in_transaction
from app.workers.queue import Job, claim, enqueue, process


def test_stalled_worker_is_fenced_and_work_applies_once(engine: Engine) -> None:
    kind, key = "test.stall", f"stall:{uuid.uuid4().hex}"
    run_in_transaction(engine, lambda c: enqueue(c, kind=kind, dedupe_key=key, priority=1000))

    first = run_in_transaction(engine, lambda c: claim(c, limit=1))
    assert [j.kind for j in first] == [kind]
    stalled = first[0]

    # The first worker hangs: its lease runs out without a heartbeat.
    with engine.begin() as c:
        c.execute(text("update jobs set lease_until = now() - interval '1 second' where id=:i"), {"i": stalled.id})

    second = run_in_transaction(engine, lambda c: claim(c, limit=1))
    assert [j.id for j in second] == [stalled.id]
    live = second[0]
    assert live.lease_token != stalled.lease_token and live.tries == stalled.tries + 1

    applied: list[str] = []

    def handler(conn: Connection, job: Job) -> None:
        applied.append(str(job.lease_token))
        conn.execute(text("update jobs set last_error='effect' where id=:i"), {"i": job.id})

    # The stalled worker wakes up and tries to finish: refused, and its effect is rolled back.
    assert process(engine, stalled, {kind: handler}) == "lease_lost"
    with engine.begin() as c:
        row = c.execute(text("select status,last_error from jobs where id=:i"), {"i": stalled.id}).one()
    assert (row.status, row.last_error) == ("running", None)

    # The worker holding the live lease completes normally, once.
    assert process(engine, live, {kind: handler}) == "done"
    with engine.begin() as c:
        row = c.execute(text("select status,last_error from jobs where id=:i"), {"i": stalled.id}).one()
    assert row.status == "done"
    assert row.last_error == "effect"
    assert applied == [str(stalled.lease_token), str(live.lease_token)]  # the stalled attempt ran but did not persist
