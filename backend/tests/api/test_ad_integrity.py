"""Invalid ad traffic prevention (policy adint-v1, on top of rewarded video policy ads-v1).

Rewards are only paid for an eligible, completed video:
- the account is at least a day old and the club has played a match (a fresh farm account earns nothing);
- a moderator has not blocked the account from ad rewards;
- the network callback arrives no sooner than a real video could finish;
- one network (full IPv4 address or IPv6 /64, stored only as a keyed hash) cannot feed many clubs;
- a platform-wide daily ceiling per currency works as a circuit breaker;
- in production only live ads pay, test ads never do, and staff accounts never earn from live ads.
Refusals and suspicious callbacks are written to ad_risk_events for the staff console."""
import dataclasses
import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.exc import DBAPIError

from app.config import settings
from app.domains.ads import integrity
from app.domains.ads.rewards import POLICY, sign
from tests.api.conftest import auth
from tests.api.test_season_play import _started, mk  # noqa: F401  (mk is a fixture)

SECRET = "test-ads-secret"
_T0: list[Any] = [None]  # events written by the current test are the ones at or after this time


@pytest.fixture(autouse=True)
def _env(monkeypatch: pytest.MonkeyPatch, engine: Engine):  # type: ignore[no-untyped-def]
    monkeypatch.setattr(settings, "ads_callback_secret", SECRET)
    monkeypatch.setattr(settings, "ads_trusted_proxy_hops", 1)
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=true where name in ('ads_rewarded','staff_console')"))
        _T0[0] = c.execute(text("select clock_timestamp()")).scalar_one()
    yield
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=false where name in ('ads_rewarded','staff_console')"))


def _policy(monkeypatch: pytest.MonkeyPatch, **over: Any) -> None:
    monkeypatch.setattr(integrity, "POLICY", dataclasses.replace(integrity.POLICY, **over))


class P:
    def __init__(self, client: TestClient, engine: Engine, tok: str, cid: str, ip: str) -> None:
        self.c, self.e, self.tok, self.cid, self.ip = client, engine, tok, cid, ip

    def h(self, key: str | None = None) -> dict[str, str]:
        return {**auth(self.tok, key), "X-Forwarded-For": f"10.9.8.7, {self.ip}"}

    def offer(self, cur: str = "purse", place: str = "wallet") -> Any:
        return self.c.post("/v1/ads/offers", json={"currency": cur, "placement": place}, headers=self.h(uuid.uuid4().hex))

    def status(self) -> dict[str, Any]:
        r = self.c.get("/v1/ads/status", headers=self.h())
        assert r.status_code == 200, r.text
        return dict(r.json())

    def cb(self, offer_id: str, txn: str | None = None) -> Any:
        txn = txn or uuid.uuid4().hex
        return self.c.post("/v1/ads/callback", json={"offer_id": offer_id, "provider_txn": txn,
                                                     "signature": sign(SECRET, offer_id, txn)})

    def account(self) -> str:
        with self.e.begin() as c:
            return str(c.execute(text("select account_id from clubs where id=:c"), {"c": self.cid}).scalar_one())

    def watched(self, offer_id: str, seconds: int = 60) -> None:
        with self.e.begin() as c:  # test-only: the video started this long ago
            c.execute(text("update ad_offers set created_at = now() - make_interval(secs => :s) where id=:i"),
                      {"s": seconds, "i": offer_id})

    def wallet(self) -> dict[str, int]:
        return dict(self.c.get("/v1/wallet", headers=auth(self.tok)).json())


def _new(client: TestClient, engine: Engine, token, ip: str = "203.0.113.5", aged: bool = True) -> P:  # type: ignore[no-untyped-def]
    t = token()
    r = client.post("/v1/clubs", json={"name": f"Adi {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(t, uuid.uuid4().hex))
    assert r.status_code == 201, r.text
    p = P(client, engine, t, r.json()["id"], ip)
    assert client.post("/v1/me/privacy/adult", json={"minimum_age": 18, "confirmed": True},
                       headers=auth(t)).status_code == 200  # consent-v1: bonus videos are 18+
    if aged:
        with engine.begin() as c:  # test-only: the account was created two days ago
            c.execute(text("update accounts set created_at = now() - interval '2 days' where id=:a"),
                      {"a": p.account()})
    return p


def _kinds(engine: Engine) -> list[str]:
    with engine.begin() as c:
        return [r[0] for r in c.execute(text("select kind from ad_risk_events where at >= :t order by at, id"),
                                        {"t": _T0[0]})]


# ---- eligibility --------------------------------------------------------------------------------------------

def test_new_account_is_not_eligible(client: TestClient, engine: Engine, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    _policy(monkeypatch, min_played_matches=0)
    p = _new(client, engine, token, aged=False)
    st = p.status()
    assert st["eligible"] is False and st["ineligible_reason"] == "new_account" and st["ineligible_message"]
    r = p.offer()
    assert r.status_code == 403 and r.json()["details"]["reason"] == "new_account"
    with engine.begin() as c:
        c.execute(text("update accounts set created_at = now() - interval '25 hours' where id=:a"), {"a": p.account()})
    assert p.status()["eligible"] is True
    assert p.offer().status_code == 201


def test_club_must_have_played_a_match(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    p = _new(client, engine, token)
    assert integrity.POLICY.min_played_matches == 1
    st = p.status()
    assert st["eligible"] is False and st["ineligible_reason"] == "play_a_match"
    r = p.offer()
    assert r.status_code == 403 and r.json()["details"]["reason"] == "play_a_match"


def test_club_that_played_a_real_match_becomes_eligible(client: TestClient, engine: Engine, mk) -> None:  # type: ignore[no-untyped-def]  # noqa: F811
    """The default policy, end to end: a real season match (not a relaxed test policy) unlocks bonus videos."""
    assert integrity.POLICY.min_played_matches == 1
    sid, ms = _started(client, mk, engine, 4)
    p = P(client, engine, ms[0].tok, ms[0].cid, "203.0.113.77")
    client.post("/v1/me/privacy/adult", json={"minimum_age": 18, "confirmed": True}, headers=auth(ms[0].tok))
    with engine.begin() as c:  # test-only: the account was created two days ago
        c.execute(text("update accounts set created_at = now() - interval '2 days' where id=:a"), {"a": p.account()})
    assert p.status()["ineligible_reason"] == "play_a_match"
    r = client.post(f"/v1/dev/seasons/{sid}/fast-forward", headers=auth(ms[0].tok))
    assert r.status_code == 200, r.text
    st = p.status()
    assert st["eligible"] is True and st["ineligible_reason"] is None
    assert p.offer().status_code == 201


def test_status_reports_mode_and_eligibility(client: TestClient, engine: Engine, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    _policy(monkeypatch, min_played_matches=0)
    st = _new(client, engine, token).status()
    assert st["mode"] == "test" and st["eligible"] is True and st["ineligible_reason"] is None
    assert st["integrity_version"] == integrity.POLICY.version


# ---- completed video only -----------------------------------------------------------------------------------

def test_callback_sooner_than_a_video_can_finish_pays_nothing(client: TestClient, engine: Engine, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    _policy(monkeypatch, min_played_matches=0)
    p = _new(client, engine, token)
    before = p.wallet()["purse_available"]
    o = p.offer().json()
    r = p.cb(o["offer_id"])  # arrives straight away
    assert r.status_code == 200 and r.json()["granted"] is False  # 200 so the network does not retry
    assert p.wallet()["purse_available"] == before
    with engine.begin() as c:
        assert c.execute(text("select status from ad_offers where id=:i"), {"i": o["offer_id"]}).scalar_one() == "expired"
    assert _kinds(engine) == ["too_fast"]
    o2 = p.offer().json()  # an honest retry still works
    p.watched(o2["offer_id"], 30)
    ok = p.cb(o2["offer_id"])
    assert ok.json()["granted"] is True
    assert p.wallet()["purse_available"] == before + POLICY.purse.amount


def test_reused_transaction_and_offer_are_logged(client: TestClient, engine: Engine, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    _policy(monkeypatch, min_played_matches=0)
    p = _new(client, engine, token)
    o = p.offer().json()
    p.watched(o["offer_id"])
    assert p.cb(o["offer_id"], "txn-one-1").json()["granted"] is True
    assert p.cb(o["offer_id"], "txn-two-2").status_code == 409  # same offer, another transaction
    assert "offer_reused" in _kinds(engine)


# ---- network and platform limits ----------------------------------------------------------------------------

def test_one_network_cannot_feed_many_clubs(client: TestClient, engine: Engine, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    _policy(monkeypatch, min_played_matches=0, network_max_clubs_24h=2)
    farm = [_new(client, engine, token, ip="198.51.100.77") for _ in range(3)]
    for p in farm[:2]:
        o = p.offer().json()
        p.watched(o["offer_id"])
        assert p.cb(o["offer_id"]).json()["granted"] is True
    r = farm[2].offer()
    assert r.status_code == 409 and r.json()["code"] == "RATE_LIMITED"
    assert "network_cap" in _kinds(engine)
    # a club on another network is unaffected, and so are the clubs that already earned today
    other = _new(client, engine, token, ip="198.51.100.78")
    assert other.offer().status_code == 201
    with engine.begin() as c:  # test-only: past the minimum gap
        c.execute(text("update ad_offers set granted_at = granted_at - interval '10 minutes' where club_id=:c"),
                  {"c": farm[0].cid})
    assert farm[0].offer().status_code == 201


def test_ipv6_is_grouped_by_64_prefix() -> None:
    a = integrity.network_key("2001:db8:1:2:aaaa::1", None, 1)
    b = integrity.network_key("2001:db8:1:2:bbbb::9", None, 1)
    c = integrity.network_key("2001:db8:1:3::1", None, 1)
    assert a == b and a != c
    assert integrity.network_key("10.0.0.1, 203.0.113.9", "127.0.0.1", 1) == "203.0.113.9"  # rightmost hop
    assert integrity.network_key("203.0.113.9", "127.0.0.1", 0) == "127.0.0.1"  # no proxy trusted
    assert integrity.network_key("not-an-ip", "127.0.0.1", 1) == "127.0.0.1"
    assert integrity.network_key(None, None, 1) is None


def test_network_is_stored_only_as_a_hash(client: TestClient, engine: Engine, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    _policy(monkeypatch, min_played_matches=0)
    p = _new(client, engine, token, ip="192.0.2.44")
    oid = p.offer().json()["offer_id"]
    with engine.begin() as c:
        h = c.execute(text("select net_hash from ad_offers where id=:i"), {"i": oid}).scalar_one()
    assert h and "192.0.2.44" not in h and len(h) == 32


def test_platform_daily_ceiling_pauses_rewards(client: TestClient, engine: Engine, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    with engine.begin() as c:  # the ceiling is platform-wide: leave room for exactly one more reward today
        so_far = integrity.granted_24h(c, "purse")
    _policy(monkeypatch, min_played_matches=0, ceiling_purse_24h=so_far + POLICY.purse.amount)
    a = _new(client, engine, token, ip="192.0.2.10")
    b = _new(client, engine, token, ip="192.0.2.11")
    oa, ob = a.offer().json(), b.offer().json()  # both issued before the ceiling is reached
    a.watched(oa["offer_id"])
    b.watched(ob["offer_id"])
    assert a.cb(oa["offer_id"]).json()["granted"] is True
    late = b.cb(ob["offer_id"])
    assert late.status_code == 200 and late.json()["granted"] is False
    assert b.offer().status_code == 409
    assert b.status()["paused"] is True
    assert "ceiling" in _kinds(engine)


# ---- test and live mode -------------------------------------------------------------------------------------

def test_test_ads_never_pay_in_production(client: TestClient, engine: Engine, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    _policy(monkeypatch, min_played_matches=0)
    p = _new(client, engine, token)
    monkeypatch.setattr(settings, "environment", "production")
    monkeypatch.setattr(settings, "ads_mode", "test")
    assert p.offer().status_code == 404
    monkeypatch.setattr(settings, "ads_mode", "live")
    r = p.offer()
    assert r.status_code == 201 and r.json()["mode"] == "live"
    with engine.begin() as c:
        assert c.execute(text("select test from ad_offers where id=:i"), {"i": r.json()["offer_id"]}).scalar_one() is False


def test_live_mode_outside_production_stays_test(client: TestClient, engine: Engine, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    _policy(monkeypatch, min_played_matches=0)
    monkeypatch.setattr(settings, "environment", "staging")
    monkeypatch.setattr(settings, "ads_mode", "live")
    r = _new(client, engine, token).offer()
    assert r.status_code == 201 and r.json()["mode"] == "test"


def test_staff_never_earn_from_live_ads(client: TestClient, engine: Engine, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    _policy(monkeypatch, min_played_matches=0)
    p = _new(client, engine, token)
    with engine.begin() as c:
        c.execute(text("insert into staff_members (account_id, role) values (:a, 'viewer')"), {"a": p.account()})
    assert p.offer().status_code == 201  # test ads are fine for staff
    monkeypatch.setattr(settings, "environment", "production")
    monkeypatch.setattr(settings, "ads_mode", "live")
    r = p.offer()
    assert r.status_code == 403 and r.json()["details"]["reason"] == "staff_live"
    assert "staff_live" in _kinds(engine)


# ---- moderator block, staff overview, retention -------------------------------------------------------------

def _staff(client: TestClient, engine: Engine, token, role: str) -> str:  # type: ignore[no-untyped-def]
    tok = token(uuid.uuid4().hex, aal="aal2")
    acc = client.get("/v1/me", headers=auth(tok)).json()["account_id"]
    with engine.begin() as c:
        c.execute(text("insert into staff_members (account_id, role) values (:a, :r)"), {"a": acc, "r": role})
    return str(tok)


def test_moderator_can_block_and_unblock_ad_rewards(client: TestClient, engine: Engine, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    _policy(monkeypatch, min_played_matches=0)
    p = _new(client, engine, token)
    o = p.offer().json()  # issued before the block
    mod = _staff(client, engine, token, "moderator")
    viewer = _staff(client, engine, token, "viewer")
    body = {"reason": "Automated video farming from one network"}
    path = f"/staff/v1/ads/accounts/{p.account()}/block"
    assert client.post(path, json=body, headers=auth(viewer, uuid.uuid4().hex)).status_code == 403
    assert client.post(path, json=body, headers={"Idempotency-Key": uuid.uuid4().hex}).status_code == 401
    key = uuid.uuid4().hex
    r = client.post(path, json=body, headers=auth(mod, key))
    assert r.status_code == 200, r.text
    assert r.json()["kind"] == "ads_block"
    again = client.post(path, json=body, headers=auth(mod, key))  # a retried click is the same action
    assert again.json()["id"] == r.json()["id"]
    assert client.post(path, json=body, headers=auth(mod, uuid.uuid4().hex)).status_code == 409  # already blocked
    st = p.status()
    assert st["eligible"] is False and st["ineligible_reason"] == "blocked"
    assert p.offer().status_code == 403
    p.watched(o["offer_id"])
    assert p.cb(o["offer_id"]).json()["granted"] is False  # an offer issued before the block pays nothing
    un = client.post(f"/staff/v1/ads/accounts/{p.account()}/unblock", json=body, headers=auth(mod, uuid.uuid4().hex))
    assert un.status_code == 200 and un.json()["kind"] == "ads_unblock"
    assert p.status()["eligible"] is True
    with engine.begin() as c:
        kinds = [x[0] for x in c.execute(text("select kind from moderation_actions where target_account_id=:a"),
                                         {"a": p.account()})]
        audited = c.execute(text("select count(*) from staff_audit where action like 'moderation ads_%'")).scalar_one()
    assert sorted(kinds) == ["ads_block", "ads_unblock"] and audited >= 2


def test_staff_overview_shows_totals_and_events_without_addresses(client: TestClient, engine: Engine, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    _policy(monkeypatch, min_played_matches=0)
    p = _new(client, engine, token, ip="192.0.2.200")
    o = p.offer().json()
    p.cb(o["offer_id"])  # too fast
    viewer = _staff(client, engine, token, "viewer")
    assert client.get("/staff/v1/ads/overview", headers=auth(token())).status_code == 404  # not staff
    r = client.get("/staff/v1/ads/overview", headers=auth(viewer))
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["integrity_version"] == integrity.POLICY.version and d["mode"] == "test"
    assert {"currency", "granted_24h", "ceiling_24h"} <= set(d["totals"][0])
    assert any(k["kind"] == "too_fast" and k["count"] >= 1 for k in d["risk_24h"])
    assert d["recent"][0]["kind"] == "too_fast" and d["recent"][0]["club_id"] == p.cid
    assert "192.0.2.200" not in r.text and all(len(x["network"]) <= 8 for x in d["recent"] if x["network"])
    with engine.begin() as c:
        assert c.execute(text("select count(*) from staff_audit where action='ads overview'")).scalar_one() >= 1


def test_risk_events_are_append_only(engine: Engine) -> None:
    with engine.begin() as c:
        c.execute(text("insert into ad_risk_events (kind, detail) values ('too_fast', 'seconds=1')"))
    with pytest.raises(DBAPIError), engine.begin() as c:
        c.execute(text("update ad_risk_events set detail='x'"))
    with pytest.raises(DBAPIError), engine.begin() as c:
        c.execute(text("insert into ad_risk_events (kind) values ('bogus')"))


def test_retention_forgets_networks_and_old_events(client: TestClient, engine: Engine, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    _policy(monkeypatch, min_played_matches=0)
    p = _new(client, engine, token)
    oid = p.offer().json()["offer_id"]
    with engine.begin() as c:  # test-only: make the offer and an event old
        c.execute(text("update ad_offers set created_at = now() - interval '31 days', expires_at = now() - interval "
                       "'30 days' where id=:i"), {"i": oid})
        c.execute(text("insert into ad_risk_events (kind, at) values ('too_fast', now() - interval '91 days'), "
                       "('too_fast', now())"))
    out = integrity.retention(engine)
    assert out["networks_cleared"] >= 1 and out["events_deleted"] >= 1
    with engine.begin() as c:
        assert c.execute(text("select net_hash from ad_offers where id=:i"), {"i": oid}).scalar_one() is None
        assert c.execute(text("select count(*) from ad_risk_events where at < now() - interval '90 days'")
                         ).scalar_one() == 0
    with pytest.raises(DBAPIError), engine.begin() as c:  # recent events cannot be deleted
        c.execute(text("delete from ad_risk_events where at >= now() - interval '1 day'"))
