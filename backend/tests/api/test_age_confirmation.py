"""Minimum age 13+ (RELEASE_GATES decision 4): the sign-up confirmation is recorded server-side, once."""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.exc import DBAPIError

from tests.api.conftest import auth

OK = {"minimum_age": 13, "confirmed": True}


def _account(engine: Engine, client: TestClient, tok: str) -> str:
    return str(client.get("/v1/me", headers=auth(tok)).json()["account_id"])


def test_defaults_to_unconfirmed(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    me = client.get("/v1/me", headers=auth(t))
    assert me.status_code == 200 and me.json()["age_confirmed"] is False
    with engine.begin() as c:
        row = c.execute(text("select age_confirmed_at, age_policy from accounts where id=:a"),
                        {"a": me.json()["account_id"]}).one()
    assert row.age_confirmed_at is None and row.age_policy is None


def test_confirm_sets_it_and_me_shows_true(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    r = client.post("/v1/me/age-confirmation", json=OK, headers=auth(t))
    assert r.status_code == 200, r.text
    body = r.json()
    assert set(body) == {"age_confirmed_at", "age_policy"}
    assert body["age_policy"] == "min-age-13-v1" and body["age_confirmed_at"]
    assert client.get("/v1/me", headers=auth(t)).json()["age_confirmed"] is True


def test_guest_can_confirm(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token(is_anonymous=True)
    assert client.post("/v1/me/age-confirmation", json=OK, headers=auth(t)).status_code == 200
    assert client.get("/v1/me", headers=auth(t)).json()["age_confirmed"] is True


def test_second_confirm_keeps_the_first_timestamp(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    first = client.post("/v1/me/age-confirmation", json=OK, headers=auth(t)).json()
    again = client.post("/v1/me/age-confirmation", json=OK, headers=auth(t))
    assert again.status_code == 200 and again.json() == first


@pytest.mark.parametrize("body", [
    {"minimum_age": 12, "confirmed": True},
    {"minimum_age": 14, "confirmed": True},
    {"minimum_age": 13, "confirmed": False},
    {"minimum_age": 13, "confirmed": True, "birth_year": 2000},
    {"minimum_age": "13", "confirmed": True},
    {"minimum_age": 13, "confirmed": "true"},
    {"minimum_age": 13},
    {},
])
def test_invalid_bodies_are_rejected(client: TestClient, token, body) -> None:  # type: ignore[no-untyped-def]
    t = token()
    r = client.post("/v1/me/age-confirmation", json=body, headers=auth(t))
    assert r.status_code == 422, (body, r.text)
    assert client.get("/v1/me", headers=auth(t)).json()["age_confirmed"] is False


def test_unauthenticated_is_401(client: TestClient) -> None:
    assert client.post("/v1/me/age-confirmation", json=OK).status_code == 401


def test_db_refuses_clearing_or_changing_once_set(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    aid = _account(engine, client, t)
    # Before it is set, a first write is allowed (this is what the API does).
    client.post("/v1/me/age-confirmation", json=OK, headers=auth(t))
    for sql in ("update accounts set age_confirmed_at=null where id=:a",
                "update accounts set age_confirmed_at=now() - interval '1 day' where id=:a",
                "update accounts set age_policy=null where id=:a",
                "update accounts set age_policy='min-age-16-v1' where id=:a"):
        with pytest.raises(DBAPIError), engine.begin() as c:
            c.execute(text(sql), {"a": aid})
    # Unrelated updates to the account still work.
    with engine.begin() as c:
        c.execute(text("update accounts set updated_at=now() where id=:a"), {"a": aid})


def test_db_requires_both_columns_together(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    aid = _account(engine, client, token())
    for sql in ("update accounts set age_confirmed_at=now() where id=:a",
                "update accounts set age_policy='min-age-13-v1' where id=:a"):
        with pytest.raises(DBAPIError), engine.begin() as c:
            c.execute(text(sql), {"a": aid})


def test_not_on_public_profile(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    import uuid
    t = token()
    client.post("/v1/me/age-confirmation", json=OK, headers=auth(t))
    cid = client.post("/v1/clubs", json={"name": f"Age {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                      headers=auth(t, "club-key-age1")).json()["id"]
    viewer = token()
    client.post("/v1/clubs", json={"name": f"Seer {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                headers=auth(viewer, "club-key-age2"))
    r = client.get(f"/v1/clubs/{cid}/public", headers=auth(viewer))
    assert r.status_code == 200, r.text
    assert "age_confirmed" not in r.text and "age_policy" not in r.text


def test_own_data_export_includes_it(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    rec = client.post("/v1/me/age-confirmation", json=OK, headers=auth(t)).json()
    ex = client.get("/v1/me/export", headers=auth(t))
    assert ex.status_code == 200, ex.text
    assert ex.json()["account"]["age_policy"] == rec["age_policy"]
    assert ex.json()["account"]["age_confirmed_at"] is not None
