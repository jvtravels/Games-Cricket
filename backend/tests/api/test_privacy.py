import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.accounts.privacy import purge_due
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr


@pytest.fixture
def mk(client: TestClient, token):  # type: ignore[no-untyped-def]
    def make() -> Mgr:
        t = token()
        r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().hex[:10]}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        assert r.status_code == 201
        return Mgr(client, t, r.json()["id"])
    return make


def test_export_is_own_data_only(mk) -> None:  # type: ignore[no-untyped-def]
    a, b = mk(), mk()
    ex = a.c.get("/v1/me/export", headers=auth(a.tok)).json()
    assert ex["club"]["id"] == a.cid and len(ex["players"]) == 18 and ex["ledger"]
    text_dump = str(ex)
    assert b.cid not in text_dump and "seed" not in text_dump and "auth_subject" not in text_dump


def test_delete_needs_confirm_and_key(mk) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    assert m.c.post("/v1/me/delete", json={"confirm": False}, headers=auth(m.tok, m.key())).status_code == 422
    assert m.c.post("/v1/me/delete", json={"confirm": True}, headers=auth(m.tok)).status_code == 422


def test_delete_blocked_by_open_listing(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    with engine.begin() as c:
        c.execute(text("update players set starter_lock_until=null where club_id=:c"), {"c": m.cid})
        pid = c.execute(text("select id from players where club_id=:c limit 1"), {"c": m.cid}).scalar()
    r = m.c.post("/v1/market/auctions", json={"player_id": str(pid), "reserve_lakh": 50, "duration_hours": 24},
                 headers=auth(m.tok, m.key()))
    assert r.status_code == 201, r.text
    d = m.c.post("/v1/me/delete", json={"confirm": True}, headers=auth(m.tok, m.key()))
    assert d.status_code == 409 and d.json()["details"]["blockers"] == ["open_listing"]


def test_delete_deactivates_then_purges(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    key = m.key()
    d = m.c.post("/v1/me/delete", json={"confirm": True}, headers=auth(m.tok, key))
    assert d.status_code == 200 and d.json()["status"] == "deleting"
    # deactivated at once: the token is refused
    assert m.c.get("/v1/me", headers=auth(m.tok)).status_code == 403
    # grace not over: purge does nothing
    purge_due(engine)
    with engine.begin() as c:
        assert c.execute(text("select status from accounts where id=(select account_id from clubs where id=:c)"),
                         {"c": m.cid}).scalar() == "deleting"
        c.execute(text("update accounts set deletion_purge_at=now() - interval '1 minute' where status='deleting' "
                       "and id=(select account_id from clubs where id=:c)"), {"c": m.cid})
    assert purge_due(engine) >= 1
    assert purge_due(engine) == 0  # a second run is a no-op
    with engine.begin() as c:
        row = c.execute(text("select a.status, a.auth_subject, c.name, c.city from clubs c join accounts a "
                             "on a.id=c.account_id where c.id=:c"), {"c": m.cid}).one()
        assert row.status == "deleted" and row.auth_subject is None and row.name.startswith("Former club")
        assert c.execute(text("select count(*) from players where club_id=:c"), {"c": m.cid}).scalar() == 18
