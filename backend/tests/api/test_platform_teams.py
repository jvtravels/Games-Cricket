"""Host (platform) clubs: pre-filled leagues, Play now, no rewards in hosted leagues, and the guards that keep
host clubs out of trades and friend requests. DB-backed: runs in CI (needs BOUNDARY_TEST_DATABASE_URL)."""
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.clubs.service import create_club
from app.domains.leagues.service import cancel_due, fill_hosts
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr
from tests.api.test_leagues import _create, _post


@pytest.fixture
def mk(client: TestClient, token):  # type: ignore[no-untyped-def]
    def make() -> Mgr:
        t = token()
        r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        assert r.status_code == 201
        return Mgr(client, t, r.json()["id"])
    return make


@pytest.fixture
def hosts(engine: Engine):  # type: ignore[no-untyped-def]
    """Eight host clubs (no login), created the same way the seed script does."""
    ids = []
    with engine.begin() as c:
        for i in range(8):
            acct = c.execute(text("insert into accounts (status) values ('onboarding') returning id")).scalar_one()
            club = create_club(c, acct, f"Testville {uuid.uuid4().int % 10**12:012d} Hosts{chr(97 + i)}", "Pune")
            c.execute(text("update clubs set is_platform=true where id=:c"), {"c": club["id"]})
            ids.append(club["id"])
    return ids


def test_play_now_fills_every_seat_and_schedules_start(client: TestClient, mk, hosts) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    r = m.c.post("/v1/leagues/play-now", json={}, headers=auth(m.tok, m.key()))
    assert r.status_code == 201, r.text
    s = r.json()
    assert s["capacity"] == 6 and s["member_count"] == 6 and s["seats_left"] == 0
    assert s["hosted"] is True and s["visibility"] == "private" and s["starts_at"] is not None
    mem = m.c.get(f"/v1/seasons/{s['id']}/members", headers=auth(m.tok, m.key())).json()
    assert sum(1 for x in mem if x["is_host"]) == 5


def test_play_now_is_limited_per_club(client: TestClient, mk, hosts) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    for _ in range(2):
        assert m.c.post("/v1/leagues/play-now", json={}, headers=auth(m.tok, m.key())).status_code == 201
    r = m.c.post("/v1/leagues/play-now", json={}, headers=auth(m.tok, m.key()))
    assert r.status_code == 409


def test_play_now_same_key_replays_once(client: TestClient, mk, hosts, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    h = auth(m.tok, "playnow-key-0001")
    a = m.c.post("/v1/leagues/play-now", json={}, headers=h)
    b = m.c.post("/v1/leagues/play-now", json={}, headers=h)
    assert a.status_code == 201 and b.json()["id"] == a.json()["id"]


def test_hosted_league_pays_no_season_rewards(client: TestClient, mk, hosts, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    from app.domains.leagues import season_run as sr
    m = mk()
    s = m.c.post("/v1/leagues/play-now", json={}, headers=auth(m.tok, m.key())).json()
    sid = uuid.UUID(s["id"])
    with engine.begin() as c:
        members = [r.club_id for r in c.execute(text("select club_id from season_members where season_id=:s"),
                                                 {"s": sid})]
        sr._reward(c, sid, 6, members[0], members[1])
        rows = c.execute(text("select paid, reason from season_rewards where season_id=:s"), {"s": sid}).all()
        assert rows and all((not r.paid) and r.reason == "hosted_league" for r in rows)
        n = c.execute(text("select count(*) from journal_entries e join journal_tx t on t.id=e.tx_id "
                           "where t.business_key like :k"), {"k": f"season_reward:{sid}:%"}).scalar_one()
        assert n == 0


def test_host_clubs_cannot_be_traded_with_or_befriended(client: TestClient, mk, hosts, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=true where name='friends'"))
    with engine.begin() as c:
        name = c.execute(text("select name from clubs where id=:i"), {"i": hosts[0]}).scalar_one()
    assert m.c.get("/v1/clubs/search", params={"q": name[:8]}, headers=auth(m.tok, m.key())).json() == []
    r = m.c.post("/v1/friends/requests", json={"club_name": name}, headers=auth(m.tok, m.key()))
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=false where name='friends'"))
    assert r.status_code == 404


def test_fill_hosts_partial_then_human_join_keeps_seats(client: TestClient, mk, hosts, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a = mk()
    s = _create(a, cap=6).json()
    with engine.begin() as c:
        added = fill_hosts(c, uuid.UUID(s["id"]), 3)
    assert added == 2
    got = a.c.get(f"/v1/seasons/{s['id']}", headers=auth(a.tok, a.key())).json()
    assert got["member_count"] == 3 and got["seats_left"] == 3 and got["hosted"] is True
    assert got["starts_at"] is None  # not full, so nothing is scheduled
    b = mk()
    assert _post(b, f"/v1/seasons/{s['id']}/join").status_code == 200


def test_deadline_on_hosted_league_never_cancels(client: TestClient, mk, hosts, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a = mk()
    s = _create(a, cap=4).json()
    sid = uuid.UUID(s["id"])
    with engine.begin() as c:
        fill_hosts(c, sid, 2)
        c.execute(text("update seasons set recruiting_deadline = now() - interval '1 hour' where id=:s"), {"s": sid})
    cancel_due(engine)
    with engine.begin() as c:
        r = c.execute(text("select status, count(*) over () from seasons s where id=:s"), {"s": sid}).one()
        assert r.status != "cancelled"
        members = c.execute(text("select count(*) from season_members where season_id=:s"), {"s": sid}).scalar_one()
    assert members == 4  # a real manager was in, so hosts filled the rest and the season starts


def test_deadline_with_no_real_manager_extends(client: TestClient, mk, hosts, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    with engine.begin() as c:
        acct = c.execute(text("insert into accounts (status) values ('onboarding') returning id")).scalar_one()
        club = create_club(c, acct, f"Lone {uuid.uuid4().int % 10**12:012d} Hosts", "Pune")
        c.execute(text("update clubs set is_platform=true where id=:c"), {"c": club["id"]})
        from app.domains.leagues.service import create_league
        v = create_league(c, club["id"], f"Lone {uuid.uuid4().int % 10**12:012d} Open", "public", 4, 1, "Asia/Kolkata", 1200)
        sid = uuid.UUID(str(v["id"]))
        c.execute(text("update seasons set has_platform=true, recruiting_deadline=now()-interval '1 hour' "
                       "where id=:s"), {"s": sid})
    cancel_due(engine)
    with engine.begin() as c:
        r = c.execute(text("select status, recruiting_deadline > now() as later from seasons where id=:s"),
                      {"s": sid}).one()
    assert r.status == "recruiting" and r.later
