"""Quality plan phase 6: authenticated reads must not write. The account row is written on first sight
only, read rate limits are counted in process memory (best effort), and writes stay counted in PostgreSQL."""
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.api import v1
from app.core import ratelimit
from app.core.errors import ApiError
from app.security import resolve_account
from tests.api.conftest import auth


def _club(client: TestClient, t: str) -> None:
    r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(t, f"club-{uuid.uuid4().hex[:12]}"))
    assert r.status_code == 201, r.text


def _xmin(engine: Engine, account_id: Any) -> str:
    with engine.begin() as c:
        return str(c.execute(text("select xmin from accounts where id=:a"), {"a": account_id}).scalar_one())


def test_repeat_requests_do_not_rewrite_the_account_row(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    me = client.get("/v1/me", headers=auth(t)).json()
    before = _xmin(engine, me["account_id"])
    for _ in range(5):
        assert client.get("/v1/me", headers=auth(t)).json()["account_id"] == me["account_id"]
    assert _xmin(engine, me["account_id"]) == before  # no new row version: nothing was written


def test_first_sight_creates_exactly_one_account_under_concurrency(engine: Engine) -> None:
    sub = f"sub-{uuid.uuid4().hex}"
    gate = threading.Barrier(8)

    def go(_: int) -> Any:
        gate.wait()
        return resolve_account(engine, sub)

    with ThreadPoolExecutor(8) as ex:
        got = list(ex.map(go, range(8)))  # an exception in any thread is re-raised here
    assert len({r.id for r in got}) == 1 and all(r.status == "onboarding" for r in got)
    with engine.begin() as c:
        assert c.execute(text("select count(*) from accounts where auth_subject=:s"), {"s": sub}).scalar_one() == 1


def test_status_changes_are_seen_without_a_write(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    me = client.get("/v1/me", headers=auth(t)).json()
    with engine.begin() as c:
        c.execute(text("update accounts set status='suspended' where id=:a"), {"a": me["account_id"]})
    assert client.get("/v1/me", headers=auth(t)).status_code == 403


def test_reads_do_not_write_rate_limit_rows_but_writes_do(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    _club(client, t)
    aid = client.get("/v1/me", headers=auth(t)).json()["account_id"]
    for path in ("/v1/me/bids", "/v1/me/listings", "/v1/inbox", "/v1/me/calendar", "/v1/market/auctions"):
        assert client.get(path, headers=auth(t)).status_code == 200, path
    with engine.begin() as c:
        rows = c.execute(text("select bucket from rate_limits where bucket like :b"), {"b": f"%{aid}"}).scalars().all()
    assert not [b for b in rows if b.startswith("api:")], rows
    assert client.post(f"/v1/club/players/{uuid.uuid4()}/release", json={"confirm": True},
                       headers=auth(t, "rel-key-00001")).status_code == 404
    with engine.begin() as c:
        hits = c.execute(text("select coalesce(sum(hits),0) from rate_limits where bucket=:b"),
                         {"b": f"write:{aid}"}).scalar_one()
    assert hits == 1  # writes stay globally counted in PostgreSQL


def test_read_limit_still_rejects_per_instance(client: TestClient, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    monkeypatch.setattr(v1, "ACCOUNT_LIMIT", 2)
    t = token()
    _club(client, t)
    codes = [client.get("/v1/me/bids", headers=auth(t)).status_code for _ in range(4)]
    assert codes == [200, 200, 429, 429], codes
    r = client.get("/v1/me/bids", headers=auth(t))
    assert r.json()["code"] == "RATE_LIMITED" and 1 <= r.json()["details"]["retry_after_s"] <= 60


def test_local_limiter_windows_and_bounded_memory(monkeypatch: pytest.MonkeyPatch) -> None:
    now = [1000.0]
    lim = ratelimit.LocalLimiter(max_buckets=5, clock=lambda: now[0])
    for _ in range(3):
        lim.hit("a", 3, 60)
    with pytest.raises(ApiError) as e:
        lim.hit("a", 3, 60)
    assert e.value.status == 429 and e.value.details["retry_after_s"] >= 1
    now[0] += 61  # next window
    lim.hit("a", 3, 60)
    for i in range(50):
        lim.hit(f"b{i}", 3, 60)
    assert len(lim) <= 5  # never grows without bound; an evicted bucket only forgets (fails open)
