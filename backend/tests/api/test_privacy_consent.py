"""Privacy and consent (policy consent-v1, docs/ADR/0012-privacy-and-consent.md).

- The Terms of Play and Privacy Notice version a player accepted is recorded (database clock), with the sign-up
  tick or later; a stale version is refused.
- "I am 18 or older" is a one-time self declaration. Without it a player is treated as under 18: no personalised
  ads and no rewarded videos.
- Personalised ads are off by default and only an adult can turn them on; every choice is logged append-only.
- The export includes the consent record and bonus video history (without the network hash); deletion erases the
  consent record and the stored network hashes."""
import dataclasses
import pathlib
import re
import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.exc import DBAPIError

from app.config import settings
from app.domains.accounts import consent
from app.domains.accounts.privacy import purge_due
from app.domains.ads import integrity
from tests.api.conftest import auth

V = consent.LEGAL_VERSION
AGE = {"minimum_age": 13, "confirmed": True}
ADULT = {"minimum_age": 18, "confirmed": True}


def _acct(client: TestClient, t: str) -> str:
    return str(client.get("/v1/me", headers=auth(t)).json()["account_id"])


def _events(engine: Engine, a: str) -> list[str]:
    with engine.begin() as c:
        return [r[0] for r in c.execute(text("select kind from consent_events where account_id=:a order by at, id"),
                                        {"a": a})]


def test_web_and_server_agree_on_the_legal_version() -> None:
    """The pages a player reads carry the same version id the server records."""
    root = pathlib.Path(__file__).resolve().parents[3]
    src = (root / "apps/boundary/src/legal/content.ts").read_text()
    m = re.search(r'export const LEGAL_VERSION = "([^"]+)"', src)
    assert m and m.group(1) == V


def test_defaults_nothing_accepted_not_adult_not_personalised(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    assert client.get("/v1/me", headers=auth(t)).json()["legal_accepted"] is False
    st = client.get("/v1/me/privacy", headers=auth(t)).json()
    assert st == {"legal_version": V, "accepted_version": None, "accepted_at": None, "legal_accepted": False,
                  "adult_confirmed": False, "adult_confirmed_at": None, "personalized_ads": False}


def test_sign_up_tick_accepts_terms_with_the_age(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    r = client.post("/v1/me/age-confirmation", json={**AGE, "legal_version": V}, headers=auth(t))
    assert r.status_code == 200, r.text
    assert client.get("/v1/me", headers=auth(t)).json()["legal_accepted"] is True
    st = client.get("/v1/me/privacy", headers=auth(t)).json()
    assert st["accepted_version"] == V and st["accepted_at"]
    assert _events(engine, _acct(client, t)) == ["legal_accepted"]


def test_older_client_age_tick_without_terms_still_works(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    assert client.post("/v1/me/age-confirmation", json=AGE, headers=auth(t)).status_code == 200
    me = client.get("/v1/me", headers=auth(t)).json()
    assert me["age_confirmed"] is True and me["legal_accepted"] is False


def test_stale_version_is_refused(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    r = client.post("/v1/me/privacy/accept", json={"version": "legal-2020-01-01"}, headers=auth(t))
    assert r.status_code == 409 and r.json()["details"]["legal_version"] == V
    r = client.post("/v1/me/age-confirmation", json={**AGE, "legal_version": "old"}, headers=auth(t))
    assert r.status_code == 409
    assert client.get("/v1/me", headers=auth(t)).json()["age_confirmed"] is False  # rolled back together


def test_accept_later_and_repeat_is_a_no_op(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    a = client.post("/v1/me/privacy/accept", json={"version": V}, headers=auth(t)).json()
    b = client.post("/v1/me/privacy/accept", json={"version": V}, headers=auth(t)).json()
    assert a["legal_accepted"] is True and a["accepted_at"] == b["accepted_at"]
    assert _events(engine, _acct(client, t)) == ["legal_accepted"]


def test_new_version_asks_again(client: TestClient, token, monkeypatch: pytest.MonkeyPatch) -> None:  # type: ignore[no-untyped-def]
    t = token()
    client.post("/v1/me/privacy/accept", json={"version": V}, headers=auth(t))
    monkeypatch.setattr(consent, "LEGAL_VERSION", "legal-2099-01-01")
    assert client.get("/v1/me", headers=auth(t)).json()["legal_accepted"] is False


def test_only_an_adult_can_turn_on_personalised_ads(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    r = client.post("/v1/me/privacy/ads", json={"personalized": True}, headers=auth(t))
    assert r.status_code == 403
    assert client.post("/v1/me/privacy/adult", json={"minimum_age": 17, "confirmed": True},
                       headers=auth(t)).status_code == 422
    st = client.post("/v1/me/privacy/adult", json=ADULT, headers=auth(t)).json()
    assert st["adult_confirmed"] is True and st["personalized_ads"] is False  # confirming 18+ opts into nothing
    assert client.post("/v1/me/privacy/ads", json={"personalized": True}, headers=auth(t)).json()["personalized_ads"]
    off = client.post("/v1/me/privacy/ads", json={"personalized": False}, headers=auth(t)).json()
    assert off["personalized_ads"] is False
    assert _events(engine, _acct(client, t)) == ["adult_confirmed", "personalized_ads_on", "personalized_ads_off"]


def test_database_keeps_the_rules(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    a = _acct(client, t)
    with pytest.raises(DBAPIError), engine.begin() as c:  # personalised ads need an adult
        c.execute(text("update accounts set personalized_ads=true where id=:a"), {"a": a})
    client.post("/v1/me/privacy/adult", json=ADULT, headers=auth(t))
    with pytest.raises(DBAPIError), engine.begin() as c:  # the 18+ record cannot be cleared
        c.execute(text("update accounts set adult_confirmed_at=null where id=:a"), {"a": a})
    with pytest.raises(DBAPIError), engine.begin() as c:  # consent history cannot be rewritten
        c.execute(text("update consent_events set kind='personalized_ads_on' where account_id=:a"), {"a": a})


def test_guest_can_use_privacy_settings(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token(is_anonymous=True)
    assert client.post("/v1/me/privacy/accept", json={"version": V}, headers=auth(t)).status_code == 200
    assert client.get("/v1/me/privacy", headers=auth(t)).json()["legal_accepted"] is True


# ---- ads -----------------------------------------------------------------------------------------------------

@pytest.fixture
def ads(monkeypatch: pytest.MonkeyPatch, engine: Engine):  # type: ignore[no-untyped-def]
    monkeypatch.setattr(settings, "ads_callback_secret", "test-ads-secret")
    monkeypatch.setattr(integrity, "POLICY", dataclasses.replace(
        integrity.POLICY, min_account_age_hours=0, min_played_matches=0, min_watch_seconds=0))
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=true where name='ads_rewarded'"))
    yield
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=false where name='ads_rewarded'"))


def _club(client: TestClient, t: str) -> None:
    r = client.post("/v1/clubs", json={"name": f"Pc {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(t, uuid.uuid4().hex))
    assert r.status_code == 201, r.text


def _offer(client: TestClient, t: str) -> Any:
    return client.post("/v1/ads/offers", json={"currency": "purse", "placement": "wallet"},
                       headers=auth(t, uuid.uuid4().hex))


def test_no_rewarded_videos_until_18_plus_confirmed(client: TestClient, token, ads) -> None:  # type: ignore[no-untyped-def]
    t = token()
    _club(client, t)
    st = client.get("/v1/ads/status", headers=auth(t)).json()
    assert st["eligible"] is False and st["ineligible_reason"] == "adult_only" and "18" in st["ineligible_message"]
    r = _offer(client, t)
    assert r.status_code == 403 and r.json()["details"]["reason"] == "adult_only"
    client.post("/v1/me/privacy/adult", json=ADULT, headers=auth(t))
    st = client.get("/v1/ads/status", headers=auth(t)).json()
    assert st["eligible"] is True and st["personalized"] is False


def test_offer_says_whether_ads_may_be_personalised(client: TestClient, token, ads) -> None:  # type: ignore[no-untyped-def]
    t = token()
    _club(client, t)
    client.post("/v1/me/privacy/adult", json=ADULT, headers=auth(t))
    assert _offer(client, t).json()["personalized"] is False
    client.post("/v1/me/privacy/ads", json={"personalized": True}, headers=auth(t))
    assert client.get("/v1/ads/status", headers=auth(t)).json()["personalized"] is True
    assert _offer(client, t).json()["personalized"] is True


# ---- export and deletion ---------------------------------------------------------------------------------------

def test_export_includes_consent_and_ad_history_without_network(client: TestClient, token, ads, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    _club(client, t)
    client.post("/v1/me/privacy/accept", json={"version": V}, headers=auth(t))
    client.post("/v1/me/privacy/adult", json=ADULT, headers=auth(t))
    assert _offer(client, t).status_code == 201
    ex = client.get("/v1/me/export", headers=auth(t)).json()
    assert [e["kind"] for e in ex["consent_history"]] == ["legal_accepted", "adult_confirmed"]
    assert ex["account"]["policy_version"] == V and ex["account"]["adult_confirmed_at"]
    assert ex["account"]["personalized_ads"] is False
    assert len(ex["ad_rewards"]) == 1 and "net_hash" not in ex["ad_rewards"][0]


def test_purge_erases_consent_record_and_network_hashes(client: TestClient, token, ads, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    _club(client, t)
    client.post("/v1/me/privacy/adult", json=ADULT, headers=auth(t))
    client.post("/v1/me/privacy/ads", json={"personalized": True}, headers=auth(t))
    client.post("/v1/ads/offers", json={"currency": "purse", "placement": "wallet"},
                headers={**auth(t, uuid.uuid4().hex), "X-Forwarded-For": "203.0.113.9"})
    a = _acct(client, t)
    with engine.begin() as c:
        assert c.execute(text("select count(*) from ad_offers o join clubs k on k.id=o.club_id "
                              "where k.account_id=:a and o.net_hash is not null"), {"a": a}).scalar_one() == 1
    assert client.post("/v1/me/delete", json={"confirm": True}, headers=auth(t, uuid.uuid4().hex)).status_code == 200
    with engine.begin() as c:  # test-only: the grace period is over
        c.execute(text("update accounts set deletion_purge_at = now() - interval '1 second' where id=:a"), {"a": a})
    purge_due(engine)
    with engine.begin() as c:
        row = c.execute(text("select status, personalized_ads from accounts where id=:a"), {"a": a}).one()
        hashes = c.execute(text("select count(*) from ad_offers o join clubs k on k.id=o.club_id "
                                "where k.account_id=:a and o.net_hash is not null"), {"a": a}).scalar_one()
    assert row.status == "deleted" and row.personalized_ads is False and hashes == 0
    assert _events(engine, a) == []
