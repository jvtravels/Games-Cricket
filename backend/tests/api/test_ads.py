import dataclasses
import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.config import settings
from app.domains.ads import integrity
from app.domains.ads.rewards import POLICY, sign
from tests.api.conftest import auth

SECRET = "test-ads-secret"



@pytest.fixture(autouse=True)
def _integrity_relaxed(monkeypatch: pytest.MonkeyPatch) -> None:
    """These tests cover the caps and ledger rules of ads-v1 (and scouting); the integrity rules (adint-v1: account
    age, a played match, minimum watch time) have their own tests in test_ad_integrity.py."""
    monkeypatch.setattr(integrity, "POLICY", dataclasses.replace(
        integrity.POLICY, adult_only=False, min_account_age_hours=0, min_played_matches=0, min_watch_seconds=0))

@pytest.fixture(autouse=True)
def _secret(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "ads_callback_secret", SECRET)


@pytest.fixture
def flag(engine: Engine):  # type: ignore[no-untyped-def]
    def set_(on: bool) -> None:
        with engine.begin() as c:
            c.execute(text("update feature_flags set enabled=:o where name='ads_rewarded'"), {"o": on})
    yield set_
    set_(False)


class P:
    def __init__(self, client: TestClient, tok: str, cid: str) -> None:
        self.c, self.tok, self.cid = client, tok, cid

    def offer(self, cur: str = "purse", place: str = "wallet") -> Any:
        return self.c.post("/v1/ads/offers", json={"currency": cur, "placement": place},
                           headers=auth(self.tok, uuid.uuid4().hex))

    def cb(self, offer_id: str, txn: str | None = None, sig: str | None = None) -> Any:
        txn = txn or uuid.uuid4().hex
        return self.c.post("/v1/ads/callback", json={
            "offer_id": offer_id, "provider_txn": txn, "signature": sig or sign(SECRET, offer_id, txn)})

    def wallet(self) -> dict[str, int]:
        return self.c.get("/v1/wallet", headers=auth(self.tok)).json()


@pytest.fixture
def p(client: TestClient, token):  # type: ignore[no-untyped-def]
    t = token()
    r = client.post("/v1/clubs", json={"name": f"Ad {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(t, "club-key-0001"))
    assert r.status_code == 201
    return P(client, t, r.json()["id"])


def _clear_gap(engine: Engine, cid: str) -> None:
    with engine.begin() as c:  # test-only: age granted rows past the minimum gap
        c.execute(text("update ad_offers set granted_at = granted_at - interval '10 minutes', "
                       "created_at = created_at - interval '10 minutes' where club_id=:c "
                       "and status='granted'"), {"c": cid})


def test_everything_is_hidden_when_flag_off(p: P, flag) -> None:  # type: ignore[no-untyped-def]
    flag(False)
    assert p.c.get("/v1/ads/status", headers=auth(p.tok)).status_code == 404
    assert p.offer().status_code == 404
    assert p.cb(str(uuid.uuid4())).status_code == 404


def test_grant_once_and_replay_is_safe(p: P, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    before = p.wallet()["purse_available"]
    o = p.offer().json()
    assert o["amount"] == POLICY.purse.amount
    r = p.cb(o["offer_id"], "txn-aaaa")
    assert r.status_code == 200 and r.json()["granted"] is True
    again = p.cb(o["offer_id"], "txn-aaaa")
    assert again.status_code == 200 and again.json() == {"granted": False, "replayed": True}
    assert p.wallet()["purse_available"] == before + POLICY.purse.amount
    other = p.cb(o["offer_id"], "txn-bbbb")  # different transaction for a used offer
    assert other.status_code == 409


def test_coins_reward_is_separate_currency(p: P, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    w = p.wallet()
    o = p.offer("coins", "result").json()
    assert p.cb(o["offer_id"]).status_code == 200
    w2 = p.wallet()
    assert w2["coins_available"] == w["coins_available"] + POLICY.coins.amount
    assert w2["purse_available"] == w["purse_available"]


def test_bad_signature_and_unknown_offer(p: P, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    o = p.offer().json()
    assert p.cb(o["offer_id"], sig="0" * 64).status_code == 401
    assert p.cb(str(uuid.uuid4())).status_code == 404
    with p.c.app.state.engine.begin() as c:
        assert c.execute(text("select status from ad_offers where id=:i"),
                         {"i": o["offer_id"]}).scalar_one() == "issued"


def test_no_live_or_bidding_placements(p: P, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    for place in ("live", "bid", "toss", "lineup", "match"):
        assert p.offer("purse", place).status_code == 422
    assert p.offer("coins", "wallet").status_code == 422  # coins only on result and earn
    assert p.offer("coins", "earn").status_code == 201
    assert p.offer("bogus", "wallet").status_code == 422


def test_minimum_gap_and_daily_cap(p: P, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    for _ in range(POLICY.purse.per_day):
        o = p.offer()
        assert o.status_code == 201
        assert p.cb(o.json()["offer_id"]).status_code == 200
        _clear_gap(engine, p.cid)
    capped = p.offer()
    assert capped.status_code == 409 and capped.json()["code"] == "RATE_LIMITED"
    st = p.c.get("/v1/ads/status", headers=auth(p.tok)).json()
    assert st["purse"]["used_today"] == POLICY.purse.per_day and st["purse"]["available"] is False


def test_gap_blocks_back_to_back_offers(p: P, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    o = p.offer().json()
    assert p.cb(o["offer_id"]).status_code == 200
    r = p.offer()
    assert r.status_code == 409 and r.json()["details"]["wait_seconds"] > 0


def test_expired_offer_cannot_be_granted(p: P, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    o = p.offer().json()
    with engine.begin() as c:
        c.execute(text("update ad_offers set expires_at = now() - interval '1 second' where id=:i"),
                  {"i": o["offer_id"]})
    assert p.cb(o["offer_id"]).status_code == 410


def test_new_offer_replaces_open_one(p: P, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    a = p.offer().json()
    b = p.offer("purse", "home").json()
    assert a["offer_id"] != b["offer_id"]
    assert p.cb(a["offer_id"]).status_code == 410
    assert p.cb(b["offer_id"]).status_code == 200


def test_ledger_stays_balanced(p: P, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    o = p.offer().json()
    p.cb(o["offer_id"])
    with engine.begin() as c:
        bad = c.execute(text("select count(*) from (select tx_id from journal_entries group by tx_id "
                             "having sum(delta) <> 0) x")).scalar_one()
        src = c.execute(text("select count(*) from journal_tx where source='ad_reward'")).scalar_one()
    assert bad == 0 and src >= 1


def test_callback_disabled_without_secret(p: P, flag, monkeypatch: pytest.MonkeyPatch) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    monkeypatch.setattr(settings, "ads_callback_secret", "")
    assert p.cb(str(uuid.uuid4())).status_code == 404


def test_unsigned_spam_does_not_block_a_signed_callback(p: P, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    """The signature is checked before the shared rate limit, so forged callbacks cannot use it up."""
    flag(True)
    with engine.begin() as c:  # test-only: start from an empty bucket so the count is exact
        c.execute(text("delete from rate_limits where bucket='ads_callback'"))
    o = p.offer().json()
    for _ in range(600):
        assert p.cb(o["offer_id"], sig="0" * 64).status_code == 401
    r = p.cb(o["offer_id"])
    assert r.status_code == 200 and r.json()["granted"] is True
