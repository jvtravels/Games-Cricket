import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.exc import DBAPIError

from app.domains.leagues.schedule import start_due
from app.domains.leagues.season_run import REWARDS, fast_forward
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


def _started(client: TestClient, mk, engine: Engine, cap: int) -> tuple[str, list[Mgr]]:  # type: ignore[no-untyped-def]
    owner = mk()
    sid = _create(owner, cap=cap).json()["id"]
    ms = [owner]
    for _ in range(cap - 1):
        m = mk()
        assert _post(m, f"/v1/seasons/{sid}/join").status_code == 200
        ms.append(m)
    with engine.begin() as c:
        c.execute(text("update seasons set starts_at = now() - interval '1 second' where id=:s"), {"s": sid})
    assert start_due(engine) >= 1
    return sid, ms


def _get(m: Mgr, path: str) -> Any:
    return m.c.get(path, headers=auth(m.tok)).json()


@pytest.mark.parametrize("cap", [4, 8])
def test_full_season_to_champion(client: TestClient, mk, engine: Engine, cap: int) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, cap)
    before = {m.cid: m.wallet() for m in ms}
    r = ms[0].c.post(f"/v1/dev/seasons/{sid}/fast-forward", headers=auth(ms[0].tok))
    assert r.status_code == 200, r.text
    n_league = cap * (cap - 1) // 2
    n_play = 1 if cap == 4 else 3
    assert r.json()["fixtures_played"] == n_league + n_play
    assert r.json()["season_status"] == "completed"
    table = _get(ms[1], f"/v1/seasons/{sid}/standings")
    assert [q["rank"] for q in table] == list(range(1, cap + 1))
    assert sum(q["wins"] for q in table) == sum(q["losses"] for q in table)
    for q in table:
        assert q["played"] == cap - 1
        assert q["points"] == 2 * q["wins"] + q["ties"] + q["no_contests"]
    # ordering contract: points, then NRR, then wins
    keys = [(-q["points"], -q["nrr"], -q["wins"]) for q in table]
    assert keys == sorted(keys)
    br = _get(ms[1], f"/v1/seasons/{sid}/bracket")
    assert [b["stage"] for b in br] == (["final"] if cap == 4 else ["semi", "semi", "final"])
    assert all(b["status"] in ("completed", "no_contest") for b in br)
    top = [q["club_id"] for q in table]
    if cap == 4:
        assert {br[0]["home_club_id"], br[0]["away_club_id"]} == set(top[:2])
    else:
        assert (br[0]["home_club_id"], br[0]["away_club_id"]) == (top[0], top[3])
        assert (br[1]["home_club_id"], br[1]["away_club_id"]) == (top[1], top[2])
    s = _get(ms[0], f"/v1/seasons/{sid}")
    assert s["status"] == "completed"
    with engine.begin() as c:
        champ = c.execute(text("select champion_club_id from seasons where id=:s"), {"s": sid}).scalar_one()
        rows = c.execute(text("select kind, amount_lakh, paid from season_rewards where season_id=:s"),
                         {"s": sid}).all()
        assert len(rows) == cap and sum(1 for r in rows if r.kind == "champion") == 1
        assert str(champ) in {m.cid for m in ms}
        # the ledger moved exactly the paid amounts, and nothing else
        paid = sum(r.amount_lakh for r in rows if r.paid)
        assert paid >= REWARDS[cap][0]
    after = {m.cid: m.wallet() for m in ms}
    gained = sum(after[c]["purse_available"] - before[c]["purse_available"] for c in after)
    assert gained == paid
    # results are immutable and every played match recorded its private seed only in the DB
    fx = _get(ms[0], f"/v1/seasons/{sid}/fixtures")
    assert all(f["home_score"] and f["away_score"] for f in fx if f["status"] == "completed")
    assert "seed" not in str(fx)
    with pytest.raises(DBAPIError), engine.begin() as c:
        c.execute(text("update matches set home_runs = 0 where fixture_id = (select id from fixtures "
                       "where season_id=:s limit 1)"), {"s": sid})
    # second fast-forward and a second worker pass are no-ops (exactly-once)
    assert fast_forward(engine, uuid.UUID(sid)) == 0
    with engine.begin() as c:
        assert c.execute(text("select count(*) from matches m join fixtures f on f.id=m.fixture_id "
                              "where f.season_id=:s"), {"s": sid}).scalar_one() == n_league + n_play
    # new season opt-in
    r2 = _post_ns(ms[0], _get(ms[0], f"/v1/seasons/{sid}")["league_id"])
    assert r2.status_code == 201 and r2.json()["number"] == 2 and r2.json()["status"] == "recruiting"
    assert _post_ns(ms[1], r2.json()["league_id"]).status_code == 404  # only the commissioner


def _post_ns(m: Mgr, league_id: str) -> Any:
    return m.c.post(f"/v1/leagues/{league_id}/new-season", headers=auth(m.tok, m.key()))


def test_incomplete_squad_is_no_contest_and_standings_pts(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    with engine.begin() as c:  # a club that cannot field 11 -> every match of theirs is no-contest
        c.execute(text("update players set status='released', club_id=null where club_id=:c and id in "
                       "(select id from players where club_id=:c order by id limit 9)"), {"c": ms[3].cid})
    fast_forward(engine, uuid.UUID(sid))
    table = _get(ms[0], f"/v1/seasons/{sid}/standings")
    bad = next(q for q in table if q["club_id"] == ms[3].cid)
    assert bad["no_contests"] == 3 and bad["points"] == 3 and bad["wins"] == 0
    with engine.begin() as c:
        paid = c.execute(text("select paid, reason from season_rewards where season_id=:s and club_id=:c"),
                         {"s": sid, "c": ms[3].cid}).one()
    assert paid.paid is False and paid.reason == "too_few_played"


def test_dev_route_hidden_outside_dev(client: TestClient, mk, engine: Engine, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    outsider = mk()
    assert outsider.c.post(f"/v1/dev/seasons/{sid}/fast-forward", headers=auth(outsider.tok)).status_code == 404
    from app.config import settings
    monkeypatch.setattr(settings, "environment", "production")
    assert ms[0].c.post(f"/v1/dev/seasons/{sid}/fast-forward", headers=auth(ms[0].tok)).status_code == 404


def test_concurrent_play_and_start_are_exactly_once(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    from concurrent.futures import ThreadPoolExecutor

    from app.domains.leagues.season_run import play_due
    owner = mk()
    sid = _create(owner, cap=4).json()["id"]
    for _ in range(3):
        assert _post(mk(), f"/v1/seasons/{sid}/join").status_code == 200
    with engine.begin() as c:
        c.execute(text("update seasons set starts_at = now() - interval '1 second' where id=:s"), {"s": sid})
    with ThreadPoolExecutor(6) as ex:  # six workers racing to start the same season
        list(ex.map(lambda _: start_due(engine), range(6)))
    with engine.begin() as c:
        assert c.execute(text("select count(*) from fixtures where season_id=:s"), {"s": sid}).scalar_one() == 6
        c.execute(text("update fixtures set scheduled_at = now() - interval '1 minute' where season_id=:s"), {"s": sid})
    with ThreadPoolExecutor(6) as ex:  # six workers racing to play them
        list(ex.map(lambda _: play_due(engine), range(6)))
    with engine.begin() as c:
        assert c.execute(text("select count(*) from matches m join fixtures f on f.id=m.fixture_id "
                              "where f.season_id=:s and f.stage='league'"), {"s": sid}).scalar_one() == 6
        assert c.execute(text("select count(*) from fixtures where season_id=:s and stage='final'"),
                         {"s": sid}).scalar_one() == 1  # playoff created exactly once
