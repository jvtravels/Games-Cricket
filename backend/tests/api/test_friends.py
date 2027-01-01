import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.api.conftest import auth


@pytest.fixture
def flag(engine: Engine):  # type: ignore[no-untyped-def]
    def set_(on: bool) -> None:
        with engine.begin() as c:
            c.execute(text("update feature_flags set enabled=:o where name='friends'"), {"o": on})
    yield set_
    set_(False)


class F:
    def __init__(self, client: TestClient, tok: str, cid: str, name: str) -> None:
        self.c, self.tok, self.cid, self.name = client, tok, cid, name

    def get(self, path: str) -> Any:
        return self.c.get(f"/v1{path}", headers=auth(self.tok))

    def post(self, path: str, body: dict | None = None) -> Any:  # type: ignore[type-arg]
        return self.c.post(f"/v1{path}", json=body or {}, headers=auth(self.tok, uuid.uuid4().hex))


@pytest.fixture
def mk(client: TestClient, token):  # type: ignore[no-untyped-def]
    def make() -> F:
        t = token()
        name = f"Fr {uuid.uuid4().int % 10**12:012d}"
        r = client.post("/v1/clubs", json={"name": name, "city": "Pune"}, headers=auth(t, "club-key-0001"))
        assert r.status_code == 201
        return F(client, t, r.json()["id"], name)
    return make


def test_off_by_default(mk) -> None:  # type: ignore[no-untyped-def]
    a = mk()
    assert a.get("/friends").status_code == 404
    assert a.post("/friends/requests", {"club_name": "Some Club"}).status_code == 404


def test_request_accept_and_lists(mk, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    a, b = mk(), mk()
    assert a.post("/friends/requests", {"club_name": b.name.upper()}).status_code == 200  # case-insensitive
    assert [x["club_id"] for x in a.get("/friends").json()["outgoing"]] == [b.cid]
    assert [x["club_id"] for x in b.get("/friends").json()["incoming"]] == [a.cid]
    assert a.post(f"/friends/{b.cid}/accept").status_code == 409  # only the addressee can accept
    assert b.post(f"/friends/{a.cid}/accept").status_code == 200
    fa, fb = a.get("/friends").json(), b.get("/friends").json()
    assert [x["club_id"] for x in fa["friends"]] == [b.cid] and [x["club_id"] for x in fb["friends"]] == [a.cid]
    assert fa["outgoing"] == [] and fb["incoming"] == []


def test_validation(mk, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    a, b = mk(), mk()
    assert a.post("/friends/requests", {"club_name": a.name}).status_code == 422  # not yourself
    assert a.post("/friends/requests", {"club_name": "No Such Club Anywhere"}).status_code == 404
    assert a.post("/friends/requests", {"club_name": b.name}).status_code == 200
    assert a.post("/friends/requests", {"club_name": b.name}).status_code == 409  # duplicate
    assert b.post("/friends/requests", {"club_name": a.name}).status_code == 409  # reverse of a pending request


def test_decline_remove_and_request_again(mk, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    a, b = mk(), mk()
    a.post("/friends/requests", {"club_name": b.name})
    assert b.post(f"/friends/{a.cid}/decline").status_code == 200
    assert b.get("/friends").json()["incoming"] == []
    assert a.post("/friends/requests", {"club_name": b.name}).status_code == 200  # can ask again
    b.post(f"/friends/{a.cid}/accept")
    assert a.post(f"/friends/{b.cid}/remove").status_code == 200
    assert a.get("/friends").json()["friends"] == [] and b.get("/friends").json()["friends"] == []


def test_compare_only_between_friends_and_shows_no_players_or_money(mk, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    a, b, c = mk(), mk(), mk()
    assert a.get(f"/friends/{b.cid}/compare").status_code == 404  # strangers
    a.post("/friends/requests", {"club_name": b.name})
    assert a.get(f"/friends/{b.cid}/compare").status_code == 404  # still pending
    b.post(f"/friends/{a.cid}/accept")
    r = a.get(f"/friends/{b.cid}/compare")
    assert r.status_code == 200
    body = r.json()
    assert set(body) == {"me", "them"}
    for side in (body["me"], body["them"]):
        assert set(side) == {"club_id", "name", "city", "squad_size", "top11_total", "top11_average", "age_days"}
        assert side["squad_size"] >= 11 and side["top11_total"] > 0 and side["top11_average"] > 0
    assert body["me"]["club_id"] == a.cid and body["them"]["club_id"] == b.cid
    assert c.get(f"/friends/{b.cid}/compare").status_code == 404  # a third party cannot look


def test_friend_limits(mk, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    from app.domains.friends import service
    a = mk()
    people = [mk() for _ in range(service.MAX_PENDING_OUT + 1)]
    for p in people[:service.MAX_PENDING_OUT]:
        assert a.post("/friends/requests", {"club_name": p.name}).status_code == 200
    assert a.post("/friends/requests", {"club_name": people[-1].name}).status_code == 409
