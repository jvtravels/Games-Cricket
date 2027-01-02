import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.wallet import daily
from app.domains.wallet.daily import POLICY
from tests.api.conftest import auth


@pytest.fixture
def flag(engine: Engine):  # type: ignore[no-untyped-def]
    def set_(on: bool) -> None:
        with engine.begin() as c:
            c.execute(text("update feature_flags set enabled=:o where name='daily_reward'"), {"o": on})
    yield set_
    set_(False)


class D:
    def __init__(self, client: TestClient, tok: str, cid: str) -> None:
        self.c, self.tok, self.cid = client, tok, cid

    def status(self) -> Any:
        return self.c.get("/v1/daily/status", headers=auth(self.tok))

    def claim(self, key: str | None = None) -> Any:
        return self.c.post("/v1/daily/claim", json={}, headers=auth(self.tok, key or uuid.uuid4().hex))

    def coins(self) -> int:
        return int(self.c.get("/v1/wallet", headers=auth(self.tok)).json()["coins_available"])


@pytest.fixture
def d(client: TestClient, token):  # type: ignore[no-untyped-def]
    t = token()
    r = client.post("/v1/clubs", json={"name": f"Daily {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(t, "club-key-0001"))
    assert r.status_code == 201
    return D(client, t, r.json()["id"])


@pytest.fixture
def clock(monkeypatch: pytest.MonkeyPatch):  # type: ignore[no-untyped-def]
    """Test-only day clock: advance(n) makes the server's 'today' n days later. Moving the real day (not the
    stored last claim) keeps each claim on its own ledger business key, as in production."""
    real = daily._today
    offset = [0]

    def shifted(conn: Any) -> tuple[Any, int]:
        day, left = real(conn)
        return day + timedelta(days=offset[0]), left
    monkeypatch.setattr(daily, "_today", shifted)

    def advance(days: int) -> None:
        offset[0] += days
    return advance


def test_off_by_default(d: D) -> None:
    assert d.status().status_code == 404 and d.claim().status_code == 404


def test_claim_once_per_day_and_pays_coins_only(d: D, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    s = d.status().json()
    assert s["available"] and s["streak"] == 0 and s["amount_coins"] == POLICY.amounts[0]
    before = d.coins()
    r = d.claim()
    assert r.status_code == 200 and r.json()["amount_coins"] == POLICY.amounts[0] and r.json()["streak"] == 1
    assert d.coins() == before + POLICY.amounts[0]
    assert d.claim().status_code == 409
    s2 = d.status().json()
    assert not s2["available"] and s2["streak"] == 1 and s2["next_in_seconds"] > 0


def test_streak_grows_and_resets_after_a_gap(d: D, flag, clock) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    before = d.coins()
    d.claim()
    clock(1)
    r = d.claim().json()
    assert r["streak"] == 2 and r["amount_coins"] == POLICY.amounts[1]
    clock(3)  # missed days
    r = d.claim().json()
    assert r["streak"] == 1 and r["amount_coins"] == POLICY.amounts[0]
    assert d.coins() == before + POLICY.amounts[0] + POLICY.amounts[1] + POLICY.amounts[0]  # every claim paid


def test_streak_cycles_after_the_last_step(d: D, flag, clock) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    before = d.coins()
    d.claim()
    for _ in range(len(POLICY.amounts)):
        clock(1)
        r = d.claim().json()
    assert r["streak"] == len(POLICY.amounts) + 1 and r["amount_coins"] == POLICY.amounts[0]
    assert d.coins() == before + sum(POLICY.amounts) + POLICY.amounts[0]  # every claim paid


def test_same_key_replays_and_concurrent_claims_pay_once(d: D, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    before = d.coins()
    k = uuid.uuid4().hex
    a, b = d.claim(k), d.claim(k)
    assert a.status_code == b.status_code == 200 and b.headers["Idempotent-Replayed"] == "true"
    assert d.coins() == before + POLICY.amounts[0]


def test_concurrent_claims_pay_once(d: D, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    before = d.coins()
    with ThreadPoolExecutor(6) as ex:
        codes = list(ex.map(lambda _: d.claim().status_code, range(6)))
    assert codes.count(200) == 1 and codes.count(409) == 5
    assert d.coins() == before + POLICY.amounts[0]


def test_balanced_ledger(d: D, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    d.claim()
    with engine.begin() as c:
        rows = c.execute(text("select t.id, sum(e.delta) s, count(*) n from journal_tx t join journal_entries e "
                              "on e.tx_id=t.id where t.source='daily_reward' group by t.id")).all()
    assert rows and all(x.s == 0 and x.n == 2 for x in rows)
