import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.players.aging import age_due
from app.workers.queue import outbox_add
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


def test_inbox_whitelist_and_read(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    with engine.begin() as c:
        outbox_add(c, topic=f"club:{m.cid}", kind="auction.won", resource_id="a1",
                   payload={"auction_id": "a1", "price_lakh": 120, "max_bid_lakh": 999})
        outbox_add(c, topic=f"club:{m.cid}", kind="secret.internal", resource_id=None, payload={})
    r = m.c.get("/v1/inbox", headers=auth(m.tok)).json()
    assert r["unread"] == 1 and len(r["items"]) == 1
    it = r["items"][0]
    assert it["kind"] == "auction.won" and it["data"] == {"auction_id": "a1", "price_lakh": 120}
    assert "999" not in str(r)
    assert m.c.post("/v1/inbox/read", json={"up_to_seq": 99}, headers=auth(m.tok, m.key())).status_code == 422
    ok = m.c.post("/v1/inbox/read", json={"up_to_seq": it["seq"]}, headers=auth(m.tok, m.key()))
    assert ok.status_code == 200 and ok.json()["unread"] == 0
    other = mk()
    assert other.c.get("/v1/inbox", headers=auth(other.tok)).json()["items"] == []


def test_tactics(mk) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    xi = m.c.get("/v1/club/lineup", headers=auth(m.tok)).json()["xi"]
    bench = m.c.get("/v1/club/lineup", headers=auth(m.tok)).json()["bench"]
    t0 = m.c.get("/v1/club/tactics", headers=auth(m.tok)).json()
    assert t0["version"] == 0 and t0["captain_effect"] is False

    def put(**kw: Any) -> Any:
        body = {"expected_version": 0, "bat_plan": "attack", "bowl_plan": "safe", **kw}
        return m.c.put("/v1/club/tactics", json=body, headers=auth(m.tok, m.key()))
    assert put(captain_id=xi[0], vice_id=xi[0]).status_code == 422
    assert put(captain_id=bench[0], vice_id=xi[1]).status_code == 422
    assert put(bat_plan="yolo").status_code == 422
    ok = put(captain_id=xi[0], vice_id=xi[1])
    assert ok.status_code == 200 and ok.json()["version"] == 1 and ok.json()["bat_plan"] == "attack"
    assert put(captain_id=xi[0], vice_id=xi[1]).status_code == 409  # stale version


def test_saved_plan_reaches_engine(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    from app.domains.clubs.tactics import plan_for_engine
    m = mk()
    m.c.put("/v1/club/tactics", json={"expected_version": 0, "bat_plan": "attack", "bowl_plan": "safe"},
            headers=auth(m.tok, m.key()))
    with engine.connect() as c:
        assert plan_for_engine(c, uuid.UUID(m.cid)) == {"bat": "attack", "bowl": "safe"}


def test_aging_and_retirement(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    club = uuid.UUID(m.cid)
    with engine.begin() as c:
        pid, before = c.execute(text(
            "select id, age from players where club_id=:c and not nontradable order by id limit 1"),
            {"c": club}).one()
        other = c.execute(text("select id from players where club_id=:c and id<>:p order by id limit 1"),
                          {"c": club, "p": pid}).scalar_one()
        c.execute(text("update players set age_year = floor(extract(epoch from now() - timestamptz '2026-12-28 00:00:00+00') / (364 * 86400.0))::int - 1, "
                       "starter_lock_until=null where id in (:p,:o)"), {"p": pid, "o": other})
        c.execute(text("update players set retire_age = 60 where id=:o"), {"o": other})
        c.execute(text("update players set retire_age = age + 1 where id=:p"), {"p": pid})
    age_due(engine)
    age_due(engine)  # replay: no second cycle
    with engine.connect() as c:
        r = c.execute(text("select age,status,last_age_cycle,club_id from players where id=:p"),
                      {"p": pid}).one()
        o = c.execute(text("select age,last_age_cycle from players where id=:p"), {"p": other}).one()
        n = c.execute(text("select count(*) from players where club_id=:c and status='owned'"),
                      {"c": club}).scalar_one()
        assert c.execute(text("select 1 from player_history where player_id=:p and "
                              "to_status='retired' and reason='age_retirement'"), {"p": pid}).first()
        lineup = c.execute(text("select count(*) from lineup_members where club_id=:c"), {"c": club}).scalar_one()
    assert r.status == "retired" and r.club_id is None and r.last_age_cycle == 1 and r.age == before + 1
    assert o.last_age_cycle == 1
    assert n >= 16 and lineup == 16


def test_retirement_deferred_while_listed(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    club = uuid.UUID(m.cid)
    with engine.begin() as c:
        pid = c.execute(text("select id from players where club_id=:c order by id limit 1"),
                        {"c": club}).scalar_one()
        c.execute(text("update players set age_year = floor(extract(epoch from now() - timestamptz '2026-12-28 00:00:00+00') / (364 * 86400.0))::int - 1, retire_age = age, "
                       "starter_lock_until = now() + interval '5 days' where id=:p"), {"p": pid})
    age_due(engine)
    with engine.connect() as c:
        assert c.execute(text("select status from players where id=:p"), {"p": pid}).scalar_one() == "owned"


def test_auto_impact_reaches_engine_only_when_flag_on(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    """A saved 'auto' Impact choice was never passed to the engine, so the promised swap never happened.
    It now reaches the match plan, behind the default-off `auto_impact` flag."""
    from app.domains.clubs.tactics import plan_for_engine
    m = mk()
    r = m.c.put("/v1/club/tactics", json={"expected_version": 0, "bat_plan": "attack", "bowl_plan": "safe",
                                          "impact_plan": "auto"}, headers=auth(m.tok, m.key()))
    assert r.status_code == 200 and r.json()["impact_plan"] == "auto"
    assert r.json()["auto_impact_active"] is False
    with engine.connect() as c:
        assert "impact" not in plan_for_engine(c, uuid.UUID(m.cid))  # flag off: saved, not used
        assert c.execute(text("select enabled from feature_flags where name='auto_impact'")).scalar_one() is False
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=true where name='auto_impact'"))
    try:
        assert m.c.get("/v1/club/tactics", headers=auth(m.tok)).json()["auto_impact_active"] is True
        with engine.connect() as c:
            assert plan_for_engine(c, uuid.UUID(m.cid)) == {"bat": "attack", "bowl": "safe", "impact": "auto"}
        m.c.put("/v1/club/tactics", json={"expected_version": 1, "bat_plan": "attack", "bowl_plan": "safe",
                                          "impact_plan": "manual"}, headers=auth(m.tok, m.key()))
        with engine.connect() as c:
            assert plan_for_engine(c, uuid.UUID(m.cid))["impact"] == "manual"
    finally:
        with engine.begin() as c:
            c.execute(text("update feature_flags set enabled=false where name='auto_impact'"))
