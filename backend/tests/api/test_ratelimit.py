import uuid

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.api import v1
from app.core.errors import ApiError
from app.core.ratelimit import hit, purge
from tests.api.conftest import auth


def test_window_counts_and_rejects_then_purges(engine: Engine) -> None:
    b = f"t:{uuid.uuid4().hex}"
    for _ in range(3):
        hit(engine, b, 3, 600)
    try:
        hit(engine, b, 3, 600)
    except ApiError as e:
        assert e.status == 429 and e.retryable and 1 <= e.details["retry_after_s"] <= 600
    else:
        raise AssertionError("4th hit must be rejected")
    with engine.begin() as c:
        c.execute(text("update rate_limits set window_start = now() - interval '2 hours' where bucket=:b"), {"b": b})
    assert purge(engine) >= 1


def test_search_is_limited_per_account(client: TestClient, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    monkeypatch.setattr(v1, "SEARCH_LIMIT", 3)
    t = token()
    assert client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                       headers=auth(t, "club-key-0001")).status_code == 201
    codes = [client.get("/v1/clubs/search", params={"q": "zz"}, headers=auth(t)).status_code for _ in range(5)]
    assert codes == [200, 200, 200, 429, 429], codes
    r = client.get("/v1/clubs/search", params={"q": "zz"}, headers=auth(t))
    assert r.json()["code"] == "RATE_LIMITED" and r.json()["retryable"] is True
    other = token()
    client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                headers=auth(other, "club-key-0001"))
    assert client.get("/v1/clubs/search", params={"q": "zz"}, headers=auth(other)).status_code == 200


def test_writes_are_limited(client: TestClient, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    t = token()
    assert client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                       headers=auth(t, "club-key-0001")).status_code == 201
    monkeypatch.setattr(v1, "WRITE_LIMIT", 2)
    codes = [client.post(f"/v1/club/players/{uuid.uuid4()}/release", json={"confirm": True},
                         headers=auth(t, f"rel-key-{i:05d}")).status_code for i in range(3)]
    assert codes == [404, 404, 429], codes


def test_club_create_is_limited_per_account(client: TestClient, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    monkeypatch.setattr(v1, "CLUB_CREATE_LIMIT", 2)
    t = token()
    codes = [client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                         headers=auth(t, f"club-key-{i:05d}")).status_code for i in range(4)]
    assert codes[0] == 201 and codes[-1] == 429, codes


def test_export_is_limited_to_three_per_hour(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                headers=auth(t, "club-key-0001"))
    codes = [client.get("/v1/me/export", headers=auth(t)).status_code for _ in range(5)]
    assert codes == [200, 200, 200, 429, 429], codes
    assert client.get("/v1/me/export", headers=auth(token())).status_code in (200, 404)


def test_per_account_api_limit(client: TestClient, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    monkeypatch.setattr(v1, "ACCOUNT_LIMIT", 3)
    t = token()
    client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                headers=auth(t, "club-key-0001"))
    codes = [client.get("/v1/me/bids", headers=auth(t)).status_code for _ in range(5)]
    assert codes[:3] == [200, 200, 200] and codes[3:] == [429, 429], codes
