import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.exc import IntegrityError

from app.domains.leagues.schedule import start_due
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr
from tests.api.test_leagues import _create, _post


@pytest.fixture
def mk(client: TestClient, token):  # type: ignore[no-untyped-def]
    def make() -> Mgr:
        t = token()
        r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        return Mgr(client, t, r.json()["id"])
    return make


def _full(mk, cap: int, **kw: Any) -> tuple[str, list[Mgr]]:  # type: ignore[no-untyped-def]
    owner = mk()
    sid = _create(owner, cap=cap, **kw).json()["id"]
    ms = [owner]
    for _ in range(cap - 1):
        m = mk()
        assert _post(m, f"/v1/seasons/{sid}/join").status_code == 200
        ms.append(m)
    return sid, ms


def _due(engine: Engine, sid: str) -> None:
    with engine.begin() as c:
        c.execute(text("update seasons set starts_at = now() - interval '1 second' where id=:s"), {"s": sid})


@pytest.mark.parametrize("cap,fx", [(4, 6), (6, 15), (8, 28), (10, 45)])
def test_start_creates_full_schedule(client: TestClient, mk, engine: Engine, cap: int, fx: int) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _full(mk, cap)
    assert start_due(engine) == 0  # starts_at is 10 minutes away
    _due(engine, sid)
    assert start_due(engine) >= 1
    s = client.get(f"/v1/seasons/{sid}", headers=auth(ms[0].tok)).json()
    assert s["status"] == "active"
    f = client.get(f"/v1/seasons/{sid}/fixtures", headers=auth(ms[1].tok)).json()
    assert len(f) == fx
    slots: set[tuple[str, str]] = set()
    for x in f:
        for c in (x["home_club_id"], x["away_club_id"]):
            assert (c, x["scheduled_at"]) not in slots
            slots.add((c, x["scheduled_at"]))
        assert x["scheduled_at"][14:16] in ("00", "30")
    cal = client.get("/v1/me/calendar", headers=auth(ms[2].tok)).json()
    assert len([x for x in cal if x["season_id"] == sid]) == cap - 1
    # Both sides carry a badge (default identity) so the Leagues row can draw the opponent crest.
    for x in cal:
        for side in ("home", "away"):
            b = x[f"{side}_badge"]
            assert b["name"] == x[f"{side}_name"] and b["crest"] and b["kit_primary"] and b["kit_pattern"]
    assert start_due(engine) == 0  # idempotent
    # a started season cannot be left or joined
    assert _post(ms[1], f"/v1/seasons/{sid}/leave").status_code == 409


def test_no_clash_across_seasons(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b, c, d = (mk() for _ in range(4))
    # same four managers in two seasons with identical time settings
    ids = []
    for _ in range(2):
        sid = _create(a, cap=4, start_minute=600).json()["id"]
        for m in (b, c, d):
            assert _post(m, f"/v1/seasons/{sid}/join").status_code == 200
        ids.append(sid)
    for sid in ids:
        _due(engine, sid)
        start_due(engine)
    with engine.begin() as cn:
        dup = cn.execute(text("select club_id, slot_start, count(*) from fixture_clubs where club_id = any(:c) "
                              "group by 1,2 having count(*) > 1"), {"c": [a.cid, b.cid, c.cid, d.cid]}).all()
        assert dup == []
        n = cn.execute(text("select count(*) from fixtures where season_id = any(:s)"), {"s": ids}).scalar_one()
        assert n == 12


def test_db_rejects_slot_clash_and_double_live(engine: Engine, mk) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _full(mk, 4)
    _due(engine, sid)
    start_due(engine)
    with engine.begin() as cn:
        row = cn.execute(text("select fixture_id, club_id, slot_start from fixture_clubs where club_id=:c limit 1"),
                         {"c": ms[0].cid}).one()
        other = cn.execute(text("select id from fixtures where season_id=:s and id<>:f limit 1"),
                           {"s": sid, "f": row.fixture_id}).scalar_one()
    with pytest.raises(IntegrityError), engine.begin() as cn:
        cn.execute(text("insert into fixture_clubs (fixture_id, club_id, slot_start) values (:f,:c,:t)"),
                   {"f": other, "c": row.club_id, "t": row.slot_start})
    with pytest.raises(IntegrityError), engine.begin() as cn:  # off-grid slot
        cn.execute(text("update fixture_clubs set slot_start = slot_start + interval '7 minutes' "
                        "where fixture_id=:f and club_id=:c"), {"f": row.fixture_id, "c": row.club_id})


def test_unschedulable_goes_to_review(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _full(mk, 4)
    with engine.begin() as cn:  # fill every slot of one club for the next 40 days
        fx = cn.execute(text("insert into fixtures (season_id, round, home_club_id, away_club_id, scheduled_at, stage) "
                             "select :s, 99, :a, :b, now() + (g * interval '30 minutes'), 'final' "
                             "from generate_series(0, 2000) g returning id, scheduled_at"),
                        {"s": sid, "a": ms[0].cid, "b": ms[1].cid}).all()
        for f in fx:
            for c in (ms[0].cid, ms[1].cid):
                cn.execute(text("insert into fixture_clubs (fixture_id, club_id, slot_start) values "
                                "(:f,:c, date_bin('30 minutes', :t, timestamptz '2000-01-01'))"),
                           {"f": f.id, "c": c, "t": f.scheduled_at})
    _due(engine, sid)
    assert start_due(engine) == 0
    s = client.get(f"/v1/seasons/{sid}", headers=auth(ms[2].tok)).json()
    assert s["status"] == "cancelled" and s["cancel_reason"] == "schedule_review"
    with engine.begin() as cn:
        assert cn.execute(text("select count(*) from fixtures where season_id=:s and stage='league'"),
                          {"s": sid}).scalar_one() == 0
