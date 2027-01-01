import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.wallet.grants import POLICY
from tests.api.conftest import auth


@pytest.fixture
def flag(engine: Engine):  # type: ignore[no-untyped-def]
    def set_(on: bool) -> None:
        with engine.begin() as c:
            c.execute(text("update feature_flags set enabled=:o where name='purse_grant'"), {"o": on})
    yield set_
    set_(False)


class P:
    def __init__(self, client: TestClient, tok: str, cid: str) -> None:
        self.c, self.tok, self.cid = client, tok, cid

    def status(self) -> Any:
        return self.c.get("/v1/grants/status", headers=auth(self.tok))

    def claim(self, key: str | None = None) -> Any:
        return self.c.post("/v1/grants/claim", json={}, headers=auth(self.tok, key or uuid.uuid4().hex))

    def purse(self) -> int:
        return int(self.c.get("/v1/wallet", headers=auth(self.tok)).json()["purse_available"])


@pytest.fixture
def p(client: TestClient, token):  # type: ignore[no-untyped-def]
    t = token()
    r = client.post("/v1/clubs", json={"name": f"Grant {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(t, "club-key-0001"))
    assert r.status_code == 201
    return P(client, t, r.json()["id"])


def _age(engine: Engine, cid: str, days: int) -> None:
    with engine.begin() as c:  # test-only: make the club older so a later cycle is current
        c.execute(text("update clubs set created_at = created_at - make_interval(days => :d) where id=:c"),
                  {"d": days, "c": cid})


def test_off_by_default(p: P) -> None:
    assert p.status().status_code == 404
    assert p.claim().status_code == 404


def test_claim_once_per_cycle_and_balances(p: P, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    s = p.status().json()
    assert s["available"] is True and s["amount_lakh"] == POLICY.amount_lakh and s["policy_version"] == POLICY.version
    before = p.purse()
    r = p.claim()
    assert r.status_code == 200 and r.json()["amount_lakh"] == POLICY.amount_lakh
    assert p.purse() == before + POLICY.amount_lakh
    again = p.claim()
    assert again.status_code == 409  # one claim per cycle, even with a fresh key
    assert p.purse() == before + POLICY.amount_lakh
    s2 = p.status().json()
    assert s2["available"] is False and s2["next_cycle_in_seconds"] > 0


def test_same_key_replays_without_a_second_grant(p: P, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    before = p.purse()
    k = uuid.uuid4().hex
    a, b = p.claim(k), p.claim(k)
    assert a.status_code == b.status_code == 200
    assert b.headers["Idempotent-Replayed"] == "true"
    assert p.purse() == before + POLICY.amount_lakh


def test_next_cycle_opens_and_missed_cycles_do_not_stack(p: P, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    assert p.claim().status_code == 200
    _age(engine, p.cid, POLICY.cycle_days * 3)  # three cycles pass unclaimed
    before = p.purse()
    assert p.claim().status_code == 200
    assert p.purse() == before + POLICY.amount_lakh  # one amount, not three
    assert p.claim().status_code == 409


def test_concurrent_claims_grant_once(p: P, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    before = p.purse()
    with ThreadPoolExecutor(8) as ex:
        codes = list(ex.map(lambda _: p.claim().status_code, range(8)))
    assert codes.count(200) == 1 and codes.count(409) == 7
    assert p.purse() == before + POLICY.amount_lakh


def test_grant_is_a_balanced_ledger_entry(p: P, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    p.claim()
    with engine.begin() as c:
        rows = c.execute(text("select t.id, sum(e.delta) s, count(*) n from journal_tx t join journal_entries e "
                              "on e.tx_id=t.id where t.source='purse_grant' group by t.id")).all()
    assert rows and all(r.s == 0 and r.n == 2 for r in rows)
    # coins are untouched
    assert int(p.c.get("/v1/wallet", headers=auth(p.tok)).json()["coins_available"]) == 250
