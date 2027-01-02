import uuid
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from app.core.names import skeleton
from tests.api.conftest import auth


@pytest.mark.parametrize("a,b", [
    ("Mumbai Kings", "mumbai  kings"), ("Mumbai Kings", "Mumbai Kingz"), ("Mumbai Kings", "Mumbaï Kingss"),
    ("Rohit XI", "R0hit XI"), ("Mumbai Kings", "Mumbai-Kings"), ("The Kings", "TheKings"),
])
def test_lookalikes_share_a_skeleton(a: str, b: str) -> None:
    assert skeleton(a) == skeleton(b)


@pytest.mark.parametrize("a,b", [("Team 11", "Team 1"), ("Mumbai Kings", "Mumbai Kites"), ("Pune XI", "Pune XII")])
def test_different_names_stay_different(a: str, b: str) -> None:
    assert skeleton(a) != skeleton(b)


def _create(client: TestClient, tok: str, name: str, city: str = "Pune"):  # type: ignore[no-untyped-def]
    return client.post("/v1/clubs", json={"name": name, "city": city}, headers=auth(tok, uuid.uuid4().hex))


def test_exact_and_lookalike_names_are_refused(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    assert _create(client, token(), "Kings Kingdom").status_code == 201
    same = _create(client, token(), "KINGS  kingdom")
    assert same.status_code == 409 and "taken" in same.json()["message"]
    lookalike = _create(client, token(), "Kingz Kingdom")
    assert lookalike.status_code == 409 and "too close" in lookalike.json()["message"]


@pytest.mark.parametrize("bad", ["Мumbai", "Kings 🏏", "<b>x</b>", "a", "12", "Раvlov XI"])
def test_odd_characters_and_shapes_are_rejected(client: TestClient, token, bad: str) -> None:  # type: ignore[no-untyped-def]
    r = _create(client, token(), bad)
    assert r.status_code == 422, r.text


def test_name_check_states(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    free = client.get("/v1/clubs/name-check", params={"name": "Zephyr Dunes"}, headers=auth(t)).json()
    assert free["available"] is True and free["reason"] == "ok"
    assert _create(client, token(), "Zephyr Dunes").status_code == 201
    taken = client.get("/v1/clubs/name-check", params={"name": "zephyr  dunes"}, headers=auth(t)).json()
    assert taken["available"] is False and taken["reason"] == "taken"
    assert 1 <= len(taken["suggestions"]) <= 3 and "Zephyr Dunes" not in taken["suggestions"]
    for s in taken["suggestions"]:
        assert client.get("/v1/clubs/name-check", params={"name": s}, headers=auth(t)).json()["available"]
    for bad in ("x", "Kings 🏏", "admin", "fuck city"):
        j = client.get("/v1/clubs/name-check", params={"name": bad}, headers=auth(t)).json()
        assert j["available"] is False and j["reason"] == "invalid" and j["suggestions"] == []


def test_name_check_needs_sign_in_and_is_limited(client: TestClient, token, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from app.api import v1
    assert client.get("/v1/clubs/name-check", params={"name": "Anything"}).status_code == 401
    monkeypatch.setattr(v1, "NAME_CHECK_LIMIT", 3)
    t = token()
    codes = [client.get("/v1/clubs/name-check", params={"name": f"Probe {i}x"}, headers=auth(t)).status_code
             for i in range(5)]
    assert codes[:3] == [200, 200, 200] and codes[-1] == 429


def test_two_accounts_racing_for_one_name_get_one_club(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    toks = [token(), token()]
    with ThreadPoolExecutor(2) as ex:
        res = list(ex.map(lambda t: _create(client, t, "Racing Rhinos").status_code, toks))
    assert sorted(res) == [201, 409]
