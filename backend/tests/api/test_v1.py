import time
import uuid
from concurrent.futures import ThreadPoolExecutor

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.api.conftest import auth

BODY = {"name": "Harbour Kings", "city": "Mumbai"}


def _name() -> dict[str, str]:
    return {"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"}


def test_health_and_ready(client: TestClient) -> None:
    assert client.get("/health/live").json() == {"status": "ok"}
    assert client.get("/health/ready").status_code == 200


@pytest.mark.parametrize("kind", ["none", "garbage", "expired", "wrong_aud", "wrong_iss", "no_exp"])
def test_invalid_jwt_denied(client: TestClient, token, kind: str) -> None:  # type: ignore[no-untyped-def]
    headers = {}
    if kind == "garbage":
        headers = {"Authorization": "Bearer not.a.jwt"}
    elif kind == "expired":
        headers = auth(token(exp=int(time.time()) - 10))
    elif kind == "wrong_aud":
        headers = auth(token(aud="other"))
    elif kind == "wrong_iss":
        headers = auth(token(iss="https://evil.invalid"))
    elif kind == "no_exp":
        headers = auth(token(exp=None))
    r = client.get("/v1/me", headers=headers)
    assert r.status_code == 401
    assert r.json()["code"] == "UNAUTHENTICATED" and "correlation_id" in r.json()


def test_create_club_welcome_funds_and_replay(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    body = _name()
    r = client.post("/v1/clubs", json=body, headers=auth(t, "key-12345678"))
    assert r.status_code == 201 and r.headers["Idempotent-Replayed"] == "false"
    r2 = client.post("/v1/clubs", json=body, headers=auth(t, "key-12345678"))
    assert r2.status_code == 201 and r2.headers["Idempotent-Replayed"] == "true"
    assert r2.json() == r.json()
    w = client.get("/v1/wallet", headers=auth(t)).json()
    assert (w["purse_available"], w["purse_reserved"]) == (4000, 0)
    assert (w["coins_available"], w["coins_reserved"]) == (250, 0)
    me = client.get("/v1/me", headers=auth(t)).json()
    assert me["status"] == "active" and me["club"]["id"] == r.json()["id"]


def test_new_key_same_account_returns_same_club_no_second_grant(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    a = client.post("/v1/clubs", json=_name(), headers=auth(t, "key-aaaaaaaa")).json()
    b = client.post("/v1/clubs", json=_name(), headers=auth(t, "key-bbbbbbbb")).json()
    assert a["id"] == b["id"]
    assert client.get("/v1/wallet", headers=auth(t)).json()["purse_available"] == 4000


def test_key_reuse_with_different_body_409(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    client.post("/v1/clubs", json=_name(), headers=auth(t, "key-12345678"))
    r = client.post("/v1/clubs", json=_name(), headers=auth(t, "key-12345678"))
    assert r.status_code == 409 and r.json()["code"] == "IDEMPOTENCY_KEY_REUSED"


def test_missing_key_and_extra_fields_rejected(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    assert client.post("/v1/clubs", json=_name(), headers=auth(t)).status_code == 422
    r = client.post("/v1/clubs", json={**_name(), "purse": 99999}, headers=auth(t, "key-12345678"))
    assert r.status_code == 422 and r.json()["code"] == "INVALID"


def test_accounts_are_isolated_and_names_unique(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    a, b = token(), token()
    ca = client.post("/v1/clubs", json=BODY | {"name": f"Iso {uuid.uuid4().int % 10**12:012d}"},
                     headers=auth(a, "key-12345678")).json()
    assert client.get("/v1/me", headers=auth(b)).json()["club"] is None
    assert client.get("/v1/wallet", headers=auth(b)).status_code == 404
    dup = client.post("/v1/clubs", json={"name": ca["name"].upper(), "city": "Xanadu"},
                      headers=auth(b, "key-87654321"))
    assert dup.status_code == 409


def test_suspended_account_blocked_even_with_valid_jwt(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    sub = uuid.uuid4().hex
    t = token(sub)
    assert client.get("/v1/me", headers=auth(t)).status_code == 200
    with engine.begin() as c:
        c.execute(text("update accounts set status='suspended' where auth_subject=:s"), {"s": sub})
    assert client.get("/v1/me", headers=auth(t)).status_code == 403


def test_concurrent_same_key_creates_one_club_one_grant(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    body = _name()

    def go(_: int) -> int:
        return client.post("/v1/clubs", json=body, headers=auth(t, "key-race-0001")).status_code

    with ThreadPoolExecutor(8) as ex:
        codes = list(ex.map(go, range(8)))
    assert set(codes) == {201}
    assert client.get("/v1/wallet", headers=auth(t)).json()["purse_available"] == 4000
    sub = jwt.decode(t, options={"verify_signature": False})["sub"]
    with engine.begin() as c:
        n = c.execute(text(
            "select count(*) from journal_tx j join clubs cl on j.ref = cl.id::text "
            "join accounts a on a.id = cl.account_id where a.auth_subject=:s "
            "and j.source='welcome'"), {"s": sub}).scalar_one()
    assert n == 2  # purse + coins, exactly once


def test_manager_name_is_stored_and_returned(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    body = {**_name(), "manager_name": "Asha Rao"}
    r = client.post("/v1/clubs", json=body, headers=auth(t, "key-mgr-0001"))
    assert r.status_code == 201 and r.json()["manager_name"] == "Asha Rao"
    me = client.get("/v1/me", headers=auth(t)).json()
    assert me["club"]["manager_name"] == "Asha Rao"


def test_manager_name_absent_is_null_and_same_replay(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    body = _name()
    r = client.post("/v1/clubs", json=body, headers=auth(t, "key-mgr-0002"))
    assert r.status_code == 201 and r.json()["manager_name"] is None
    r2 = client.post("/v1/clubs", json=body, headers=auth(t, "key-mgr-0002"))
    assert r2.headers["Idempotent-Replayed"] == "true" and r2.json() == r.json()


@pytest.mark.parametrize("bad", ["A", "x" * 33, "   ", "<b>Asha</b>"])
def test_manager_name_is_validated(client: TestClient, token, bad: str) -> None:  # type: ignore[no-untyped-def]
    r = client.post("/v1/clubs", json={**_name(), "manager_name": bad}, headers=auth(token(), "key-mgr-0003"))
    assert r.status_code == 422
