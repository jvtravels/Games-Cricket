import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.api.conftest import auth
from tests.api.test_auctions import Mgr


@pytest.fixture
def mk(client: TestClient, token):  # type: ignore[no-untyped-def]
    def make(name: str | None = None) -> Mgr:
        t = token()
        r = client.post("/v1/clubs", json={"name": name or f"Rel {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        assert r.status_code == 201
        return Mgr(client, t, r.json()["id"])
    return make


def _rel(m: Mgr, pid: str, confirm: bool = True) -> Any:
    return m.c.post(f"/v1/club/players/{pid}/release", json={"confirm": confirm},
                    headers=auth(m.tok, m.key()))


def _squad(m: Mgr) -> list[dict[str, Any]]:
    return m.c.get("/v1/club/roster", headers=auth(m.tok)).json()["players"]  # type: ignore[no-any-return]


def test_release_rules(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    s = _squad(m)
    assert len(s) == 18
    assert _rel(m, s[-1]["id"], confirm=False).status_code == 422
    assert _rel(m, str(uuid.uuid4())).status_code == 404
    r = _rel(m, s[-1]["id"])
    assert r.status_code == 200 and r.json()["player_id"] == s[-1]["id"]
    ids = {p["id"] for p in _squad(m)}
    assert s[-1]["id"] not in ids and len(ids) == 17
    lineup = client.get("/v1/club/lineup", headers=auth(m.tok)).json()
    assert s[-1]["id"] not in str(lineup)
    with engine.begin() as c:
        row = c.execute(text("select status, club_id from players where id=:p"), {"p": s[-1]["id"]}).one()
        assert row.status == "system_pool" and row.club_id is None
        assert c.execute(text("select count(*) from player_history where player_id=:p and reason='release'"),
                         {"p": s[-1]["id"]}).scalar_one() == 1
    assert _rel(m, s[-1]["id"]).status_code == 404  # already gone (irreversible)
    # keep releasing down to the legal floor of 16, then refuse
    assert _rel(m, _squad(m)[-1]["id"]).status_code == 200
    assert len(_squad(m)) == 16
    assert _rel(m, _squad(m)[-1]["id"]).status_code == 409


def test_cannot_release_listed_player(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    with engine.begin() as c:
        c.execute(text("update players set starter_lock_until=null where club_id=:c"), {"c": m.cid})
    pid = _squad(m)[-1]["id"]
    assert client.post("/v1/market/auctions", headers=auth(m.tok, m.key()),
                       json={"player_id": pid, "reserve_lakh": 100, "duration_hours": 2}).status_code == 201
    assert _rel(m, pid).status_code == 409


def test_club_search(client: TestClient, mk) -> None:  # type: ignore[no-untyped-def]
    tag = f"{uuid.uuid4().int % 10**8:08d}"  # digits, not hex: see docs/ENGINEERING_RULES.md backend rule 4
    me, a, b = mk(f"Zq{tag} Me"), mk(f"Zq{tag} Alpha"), mk(f"Zq{tag} Beta")
    r = client.get("/v1/clubs/search", params={"q": f"zq{tag}"}, headers=auth(me.tok))
    assert r.status_code == 200
    names = [h["name"] for h in r.json()]
    assert names == [f"Zq{tag} Alpha", f"Zq{tag} Beta"]  # excludes me, sorted, no private fields
    assert set(r.json()[0]) == {"id", "name", "city"}
    assert client.get("/v1/clubs/search", params={"q": "z"}, headers=auth(me.tok)).status_code == 422
    assert client.get("/v1/clubs/search", params={"q": "%%"}, headers=auth(me.tok)).json() == []
    assert a.cid and b.cid
