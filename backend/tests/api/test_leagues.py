import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.leagues.service import cancel_due
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr


@pytest.fixture
def mk(client: TestClient, token):  # type: ignore[no-untyped-def]
    def make() -> Mgr:
        t = token()
        r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        assert r.status_code == 201
        return Mgr(client, t, r.json()["id"])
    return make


def _create(m: Mgr, vis: str = "public", cap: int = 4, **kw: Any) -> Any:
    body = {"name": f"League {uuid.uuid4().int % 10**12:012d}", "visibility": vis, "capacity": cap,
            "timezone": "Asia/Kolkata", "start_minute": 1200, **kw}
    return m.c.post("/v1/leagues", json=body, headers=auth(m.tok, m.key()))


def _post(m: Mgr, path: str, body: dict[str, Any] | None = None) -> Any:
    return m.c.post(path, json=body, headers=auth(m.tok, m.key())) if body is not None else \
        m.c.post(path, headers=auth(m.tok, m.key()))


def test_create_discover_join_fill(client: TestClient, mk) -> None:  # type: ignore[no-untyped-def]
    a, b, c, d, e = (mk() for _ in range(5))
    r = _create(a)
    assert r.status_code == 201
    s = r.json()
    assert s["member_count"] == 1 and s["seats_left"] == 3 and s["i_am_commissioner"]
    assert s["invite_token"] and s["status"] == "recruiting" and s["frequency"] == 3
    sid = s["id"]
    found = client.get("/v1/leagues/discover", headers=auth(b.tok)).json()
    hit = next(x for x in found if x["id"] == sid)
    assert hit["invite_token"] is None and hit["invite_expires_at"] is None and not hit["i_am_member"]
    assert _post(a, f"/v1/seasons/{sid}/join").status_code == 409  # already in
    for m in (b, c):
        assert _post(m, f"/v1/seasons/{sid}/join").status_code == 200
    last = _post(d, f"/v1/seasons/{sid}/join").json()
    assert last["member_count"] == 4 and last["starts_at"] is not None
    assert _post(e, f"/v1/seasons/{sid}/join").status_code == 409  # full
    assert sid not in [x["id"] for x in client.get("/v1/leagues/discover", headers=auth(e.tok)).json()]
    mem = client.get(f"/v1/seasons/{sid}/members", headers=auth(b.tok)).json()
    assert [x["is_commissioner"] for x in mem].count(True) == 1 and len(mem) == 4
    assert len(client.get("/v1/me/leagues", headers=auth(b.tok)).json()) == 1


@pytest.mark.parametrize("cap", [4, 6, 8, 10])
def test_capacity_sizes(client: TestClient, mk, cap: int) -> None:  # type: ignore[no-untyped-def]
    owner = mk()
    sid = _create(owner, cap=cap).json()["id"]
    for _ in range(cap - 1):
        assert _post(mk(), f"/v1/seasons/{sid}/join").status_code == 200
    assert _post(mk(), f"/v1/seasons/{sid}/join").status_code == 409
    assert client.get(f"/v1/seasons/{sid}", headers=auth(owner.tok)).json()["member_count"] == cap


def test_validation(client: TestClient, mk) -> None:  # type: ignore[no-untyped-def]
    a = mk()
    assert _create(a, cap=5).status_code == 422
    assert _create(a, frequency=4).status_code == 422
    assert _create(a, timezone="Mars/Base").status_code == 422
    assert _create(a, start_minute=1440).status_code == 422
    assert _create(a, name="x").status_code == 422
    assert _create(a, vis="secret").status_code == 422


def test_private_invite_flow(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b, c = mk(), mk(), mk()
    s = _create(a, vis="private").json()
    sid, tok = s["id"], s["invite_token"]
    assert sid not in [x["id"] for x in client.get("/v1/leagues/discover", headers=auth(b.tok)).json()]
    assert client.get(f"/v1/seasons/{sid}", headers=auth(b.tok)).status_code == 404
    assert client.get(f"/v1/seasons/{sid}/members", headers=auth(b.tok)).status_code == 404
    assert _post(b, f"/v1/seasons/{sid}/join").status_code == 404  # no route enumeration
    assert _post(b, "/v1/seasons/join-invite", {"token": "nope"}).status_code == 404
    j = _post(b, "/v1/seasons/join-invite", {"token": tok})
    assert j.status_code == 200 and j.json()["i_am_member"] and j.json()["invite_token"] is None
    # rotation invalidates the old token; only the commissioner may rotate
    assert _post(b, f"/v1/seasons/{sid}/invites/rotate").status_code == 403
    new = _post(a, f"/v1/seasons/{sid}/invites/rotate").json()["invite_token"]
    assert new and new != tok
    assert _post(c, "/v1/seasons/join-invite", {"token": tok}).status_code == 404
    # expiry
    with engine.begin() as cn:
        cn.execute(text("update seasons set invite_expires_at = now() - interval '1 minute' where id=:s"),
                   {"s": sid})
    assert _post(c, "/v1/seasons/join-invite", {"token": new}).status_code == 404
    new2 = _post(a, f"/v1/seasons/{sid}/invites/rotate").json()["invite_token"]
    assert _post(c, "/v1/seasons/join-invite", {"token": new2}).status_code == 200


def test_leave_succession_and_empty_cancel(client: TestClient, mk) -> None:  # type: ignore[no-untyped-def]
    a, b, c = mk(), mk(), mk()
    sid = _create(a).json()["id"]
    _post(b, f"/v1/seasons/{sid}/join")
    _post(c, f"/v1/seasons/{sid}/join")
    assert _post(a, f"/v1/seasons/{sid}/leave").json()["status"] == "left"
    s = client.get(f"/v1/seasons/{sid}", headers=auth(b.tok)).json()
    assert s["i_am_commissioner"] and s["member_count"] == 2  # earliest joined succeeds
    assert _post(a, f"/v1/seasons/{sid}/leave").status_code == 404  # no longer a member
    assert _post(b, f"/v1/seasons/{sid}/leave").json()["status"] == "left"
    assert _post(c, f"/v1/seasons/{sid}/leave").json()["status"] == "cancelled"
    assert client.get(f"/v1/seasons/{sid}", headers=auth(c.tok)).json()["status"] == "cancelled"


def test_format_edit_rules(client: TestClient, mk) -> None:  # type: ignore[no-untyped-def]
    a, b = mk(), mk()
    sid = _create(a).json()["id"]
    r = a.c.patch(f"/v1/seasons/{sid}", json={"capacity": 8, "name": "Renamed Cup"},
                  headers=auth(a.tok, a.key()))
    assert r.status_code == 200 and r.json()["capacity"] == 8 and r.json()["league_name"] == "Renamed Cup"
    _post(b, f"/v1/seasons/{sid}/join")
    r = a.c.patch(f"/v1/seasons/{sid}", json={"capacity": 6}, headers=auth(a.tok, a.key()))
    assert r.status_code == 409
    r = b.c.patch(f"/v1/seasons/{sid}", json={"capacity": 6}, headers=auth(b.tok, b.key()))
    assert r.status_code == 403


def test_live_season_cap_is_a_policy(client: TestClient, mk, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from app.config import settings
    assert settings.max_live_seasons == 50  # platform default
    monkeypatch.setattr(settings, "max_live_seasons", 3)
    a = mk()
    for _ in range(3):
        assert _create(a).status_code == 201
    r = _create(a)
    assert r.status_code == 409 and r.json()["code"] == "SEASON_CAP" and "at most 3" in r.json()["message"]
    other = _create(mk()).json()["id"]
    assert _post(a, f"/v1/seasons/{other}/join").json()["code"] == "SEASON_CAP"


def test_last_seat_race(client: TestClient, mk) -> None:  # type: ignore[no-untyped-def]
    owner = mk()
    sid = _create(owner, cap=4).json()["id"]
    rivals = [mk() for _ in range(8)]
    with ThreadPoolExecutor(8) as ex:
        codes = list(ex.map(lambda m: _post(m, f"/v1/seasons/{sid}/join").status_code, rivals))
    assert codes.count(200) == 3 and codes.count(409) == 5
    assert client.get(f"/v1/seasons/{sid}", headers=auth(owner.tok)).json()["member_count"] == 4


def test_simultaneous_join_cap(client: TestClient, mk, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from app.config import settings
    monkeypatch.setattr(settings, "max_live_seasons", 3)
    me = mk()
    sids = [_create(mk()).json()["id"] for _ in range(6)]
    with ThreadPoolExecutor(6) as ex:
        codes = list(ex.map(lambda s: _post(me, f"/v1/seasons/{s}/join").status_code, sids))
    assert codes.count(200) == 3 and codes.count(409) == 3
    assert len(client.get("/v1/me/leagues", headers=auth(me.tok)).json()) == 3


def test_idempotent_create_and_timeout_sweeper(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a = mk()
    body = {"name": "Idem Cup", "visibility": "public", "capacity": 4, "timezone": "Asia/Kolkata",
            "start_minute": 600}
    h = auth(a.tok, "league-create-key-1")
    r1 = client.post("/v1/leagues", json=body, headers=h)
    r2 = client.post("/v1/leagues", json=body, headers=h)
    assert r1.status_code == 201 and r2.json()["id"] == r1.json()["id"]
    assert r2.headers["Idempotent-Replayed"] == "true"
    sid = r1.json()["id"]
    with engine.begin() as cn:
        cn.execute(text("update seasons set recruiting_deadline = now() - interval '1 minute' where id=:s"),
                   {"s": sid})
    assert cancel_due(engine) >= 1
    with engine.begin() as cn:
        row = cn.execute(text("select status, cancel_reason from seasons where id=:s"), {"s": sid}).one()
        assert (row.status, row.cancel_reason) == ("cancelled", "recruiting_timeout")
        assert cn.execute(text("select count(*) from outbox where kind='season.cancelled' and "
                               "resource_id=:s"), {"s": sid}).scalar_one() == 1
    assert _post(mk(), f"/v1/seasons/{sid}/join").status_code in (404, 409)
