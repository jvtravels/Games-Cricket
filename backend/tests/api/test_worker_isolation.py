"""Phase 1 of the quality plan: one bad row, sweep or job must not stop background work.

Before this change a single exception in any sweep killed the worker process, and after a restart the same
row sorted first again, so settlements, fixtures and live matches all stopped."""
import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.db import run_in_transaction
from app.domains.market import settlement
from app.workers import runner, sweep
from app.workers.queue import MAX_TRIES, claim, enqueue
from tests.api.test_auctions import _list
from tests.api.test_worker_process import _mgr


@pytest.fixture(autouse=True)
def _fresh() -> None:
    sweep.reset()


def _end_now(engine: Engine, aid: str) -> None:
    with engine.begin() as c:
        c.execute(text("update auctions set original_end_at=now()-interval '1 second', "
                       "end_at=now()-interval '1 second' where id=:a"), {"a": aid})


def _status(engine: Engine, aid: str) -> str:
    with engine.begin() as c:
        return str(c.execute(text("select status from auctions where id=:a"), {"a": aid}).scalar_one())


def test_poisoned_auction_does_not_block_a_healthy_one(client: TestClient, token, engine: Engine,  # type: ignore[no-untyped-def]
                                                       monkeypatch: pytest.MonkeyPatch) -> None:
    s1, s2, b = _mgr(client, token), _mgr(client, token), _mgr(client, token)
    bad, good = _list(client, engine, s1, reserve=100), _list(client, engine, s2, reserve=100)
    assert b.bid(bad, 150).status_code == 200 and b.bid(good, 150).status_code == 200
    _end_now(engine, bad)
    _end_now(engine, good)
    with engine.begin() as c:  # the bad one sorts first, as in the crash loop
        c.execute(text("update auctions set original_end_at = original_end_at - interval '1 hour', "
                       "end_at = end_at - interval '1 hour' where id=:a"), {"a": bad})

    real = settlement.settle_auction

    def settle(c: Any, aid: Any) -> Any:
        if str(aid) == bad:
            raise RuntimeError("corrupt row")
        return real(c, aid)

    monkeypatch.setattr(settlement, "settle_auction", settle)
    out = settlement.settle_due(engine)
    assert out.get(good) == "sold" and bad not in out
    assert _status(engine, good) == "sold" and _status(engine, bad) == "open"
    assert ("auction.settle", bad) in sweep.failures()

    # Once the row is fixed and its backoff has passed, the next sweep settles it.
    monkeypatch.setattr(settlement, "settle_auction", real)
    sweep.reset()
    assert settlement.settle_due(engine).get(bad) == "sold"


def test_one_failing_sweep_does_not_stop_the_others(monkeypatch: pytest.MonkeyPatch) -> None:
    ran: list[str] = []

    def fake(name: str, fail: bool = False) -> Any:
        def f(*_a: Any, **_k: Any) -> int:
            ran.append(name)
            if fail:
                raise RuntimeError(name)
            return 0
        return f

    names = [n for n, _ in runner.SWEEPS]
    assert {"settle_due", "expire_due", "cancel_due", "start_due", "play_due", "age_due", "purge_due"} <= set(names)
    monkeypatch.setattr(runner, "SWEEPS", [(n, fake(n, fail=(n == names[0]))) for n in names])
    monkeypatch.setattr(runner, "enqueue_feed", fake("feed", fail=True))
    runner.sweep(object())  # type: ignore[arg-type]
    assert ran == [*names, "feed"]


def test_job_that_keeps_killing_the_worker_becomes_dead(engine: Engine) -> None:
    kind = "test.crash"
    key = f"crash:{uuid.uuid4().hex}"
    run_in_transaction(engine, lambda c: enqueue(c, kind=kind, dedupe_key=key, priority=2000))
    # The job was claimed MAX_TRIES times and the worker died each time, so the lease simply expired.
    with engine.begin() as c:
        c.execute(text("update jobs set status='running', tries=:t, lease_token=gen_random_uuid(), "
                       "lease_until=now()-interval '1 second' where dedupe_key=:k"), {"t": MAX_TRIES, "k": key})
    claimed = run_in_transaction(engine, lambda c: claim(c, limit=1))  # highest priority: this job
    assert claimed == []  # not handed to a worker again
    with engine.begin() as c:
        row = c.execute(text("select status, last_error, tries, lease_token from jobs where dedupe_key=:k"),
                        {"k": key}).one()
    assert (row.status, row.last_error, row.tries, row.lease_token) == ("dead", "lease_expired", MAX_TRIES, None)


def test_expired_lease_below_the_limit_is_still_reclaimed(engine: Engine) -> None:
    kind = "test.reclaim"
    key = f"reclaim:{uuid.uuid4().hex}"
    run_in_transaction(engine, lambda c: enqueue(c, kind=kind, dedupe_key=key, priority=3000))
    with engine.begin() as c:
        c.execute(text("update jobs set status='running', tries=:t, lease_token=gen_random_uuid(), "
                       "lease_until=now()-interval '1 second' where dedupe_key=:k"), {"t": MAX_TRIES - 1, "k": key})
    claimed = run_in_transaction(engine, lambda c: claim(c, limit=1))
    assert [(j.kind, j.tries) for j in claimed] == [(kind, MAX_TRIES)]
    with engine.begin() as c:  # leave nothing runnable behind for other tests
        c.execute(text("update jobs set status='done', lease_token=null, lease_until=null where dedupe_key=:k"),
                  {"k": key})
