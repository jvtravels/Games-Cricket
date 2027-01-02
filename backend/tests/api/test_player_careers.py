"""Player career system: stats recorded with each result, career totals and bests, awards, milestones,
honours, transfer detail and the retired archive. Everything is written by the server in the result's
own transaction; the client can only read."""
import uuid
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.db import run_in_transaction
from app.domains.leagues.season_run import fast_forward
from app.domains.market.settlement import settle_auction
from app.domains.players import career
from app.domains.players.aging import age_due
from tests.api import test_season_play
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr, _list
from tests.api.test_season_play import _get, _started
from tests.api.test_settlement import _end

mk = test_season_play.mk  # the shared club-maker fixture

PRIVATE = ("potential", "retire_age", "email", "seed", "purse", "balance", "growth")


def _season(client: TestClient, mk, engine: Engine) -> tuple[str, list[Mgr]]:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    fast_forward(engine, uuid.UUID(sid))
    return sid, ms


def test_every_result_records_player_stats_and_careers(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    sid, _ = _season(client, mk, engine)
    with engine.begin() as c:
        played = c.execute(text(
            "select f.id, f.home_club_id h, f.away_club_id a, m.home_runs hr, m.away_runs ar, m.home_wickets hw, "
            "m.away_wickets aw from fixtures f join matches m on m.fixture_id=f.id "
            "where f.season_id=:s and m.outcome<>'no_contest'"), {"s": sid}).all()
        assert len(played) == 7
        for f in played:
            rows = c.execute(text("select * from player_match_stats where fixture_id=:f"), {"f": f.id}).mappings().all()
            for club, runs, wk in ((f.h, f.hr, f.hw), (f.a, f.ar, f.aw)):
                side = [r for r in rows if r["club_id"] == club]
                assert len(side) >= 11  # the whole XI appears, plus any impact substitute who took part
                assert sum(r["runs"] for r in side) <= runs  # the rest are extras
                assert sum(1 for r in side if r["out"]) == wk
            assert sum(1 for r in rows if r["potm"]) == 1
        # Careers equal the sum of the recorded matches, player by player.
        bad = c.execute(text(
            "select k.player_id from player_careers k join (select player_id, count(*) n, sum(runs) r, "
            "sum(wickets) w, max(runs) hs, count(*) filter (where potm) pm, count(*) filter (where batted) inn "
            "from player_match_stats group by player_id) s on s.player_id=k.player_id "
            "where k.matches<>s.n or k.runs<>s.r or k.wickets<>s.w or k.high_score<>s.hs or k.potm<>s.pm "
            "or k.innings<>s.inn")).all()
        assert bad == []
        assert c.execute(text("select count(*) from player_awards where kind='potm' and season_id=:s"),
                         {"s": sid}).scalar_one() == 7


def test_record_is_exactly_once(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    sid, _ = _season(client, mk, engine)
    with engine.begin() as c:
        fid = c.execute(text("select f.id from fixtures f join matches m on m.fixture_id=f.id "
                             "where f.season_id=:s and m.outcome<>'no_contest' limit 1"), {"s": sid}).scalar_one()
        before = c.execute(text("select sum(matches), sum(runs), sum(potm) from player_careers")).one()
        rows = c.execute(text("select player_id, club_id from player_match_stats where fixture_id=:f"),
                         {"f": fid}).all()
    # Replaying the write for a fixture already recorded must not count anything twice.
    f = {"id": fid, "home_club_id": rows[0].club_id, "away_club_id": rows[-1].club_id, "season_id": uuid.UUID(sid),
         "stage": "league"}
    fake = {"winner": 0, "innings": [
        {"bat": 0, "batters": {str(rows[0].player_id): {"runs": 99, "balls": 10, "fours": 0, "sixes": 0, "out": False}},
         "bowlers": {}},
        {"bat": 1, "batters": {}, "bowlers": {}}],
        "teams": [{"xi": [str(rows[0].player_id)]}, {"xi": []}]}
    run_in_transaction(engine, lambda c: career.record_match(c, f, fake))
    with engine.begin() as c:
        assert c.execute(text("select sum(matches), sum(runs), sum(potm) from player_careers")).one() == before


def test_season_awards_titles_and_endpoints(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _season(client, mk, engine)
    with engine.begin() as c:
        champ = c.execute(text("select champion_club_id from seasons where id=:s"), {"s": sid}).scalar_one()
        kinds = {r.kind: r for r in c.execute(text(
            "select kind, player_id, value, policy_version from player_awards where season_id=:s and kind<>'potm'"),
            {"s": sid})}
        top_runs = c.execute(text("select max(t) from (select sum(runs) t from player_match_stats where season_id=:s "
                                  "group by player_id) x"), {"s": sid}).scalar_one()
        titled = {r.player_id for r in c.execute(text("select player_id from player_titles where season_id=:s"),
                                                  {"s": sid})}
        appeared = {r.player_id for r in c.execute(text(
            "select distinct player_id from player_match_stats where season_id=:s and club_id=:c"),
            {"s": sid, "c": champ})}
    assert set(kinds) == {"season_most_runs", "season_most_wickets", "season_player"}
    assert kinds["season_most_runs"].value == top_runs
    assert all(k.policy_version == career.AWARDS.version for k in kinds.values())
    assert titled == appeared and titled

    aw = _get(ms[1], f"/v1/seasons/{sid}/awards")
    assert {a["kind"] for a in aw} == set(kinds) | {"potm"}
    pid = str(next(iter(titled)))
    r = ms[2].c.get(f"/v1/players/{pid}/career", headers=auth(ms[2].tok))  # any signed-in manager can read it
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["totals"]["matches"] >= 1 and body["titles"][0]["season_id"] == sid
    assert body["franchises"] and body["franchises"][0]["club_id"]
    assert not any(k in r.text for k in PRIVATE)
    assert ms[0].c.get(f"/v1/players/{uuid.uuid4()}/career", headers=auth(ms[0].tok)).status_code == 404


def test_milestones_are_reached_once() -> None:
    before = {"runs": 240, "wickets": 24, "matches": 9, "fifties": 0, "hundreds": 0, "potm": 0}
    after = {"runs": 262, "wickets": 26, "matches": 10, "fifties": 1, "hundreds": 0, "potm": 1}
    got = career.crossed(before, after, {"wickets": 4})
    assert set(got) == {"runs_250", "wickets_25", "matches_10", "first_fifty", "first_potm", "haul_4w"}
    assert career.crossed(after, after, {"wickets": 1}) == []


def test_transfers_record_clubs_and_price(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b = mk(), mk()
    aid = _list(client, engine, s, reserve=100)
    pid = client.get(f"/v1/market/auctions/{aid}", headers=auth(s.tok)).json()["player"]["id"]
    assert b.bid(aid, 250).status_code == 200
    _end(engine, aid)
    assert run_in_transaction(engine, lambda c: settle_auction(c, uuid.UUID(aid))) == "sold"
    body = client.get(f"/v1/players/{pid}/career", headers=auth(b.tok)).json()
    moves = [t for t in body["transfers"] if t["kind"] == "auction"]
    assert len(moves) == 1
    assert moves[0]["from_club_id"] == s.cid and moves[0]["to_club_id"] == b.cid and moves[0]["price_lakh"] == 100
    assert [f["club_id"] for f in body["franchises"]] == [s.cid, b.cid]


def test_retired_archive(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    with engine.begin() as c:
        pid, name = c.execute(text("select id, name from players where club_id=:c and not nontradable "
                                   "order by id limit 1"), {"c": m.cid}).one()
        c.execute(text("update players set age_year = floor(extract(epoch from now() - timestamptz '2026-12-28 00:00:00+00') / (364 * 86400.0))::int - 1, starter_lock_until=null, "
                       "retire_age = age + 1 where id=:p"), {"p": pid})
    age_due(engine)
    with engine.begin() as c:
        assert c.execute(text("select retired_at is not null from players where id=:p"), {"p": pid}).scalar_one()
    page = m.c.get("/v1/retired-players", params={"q": name[:6]}, headers=auth(m.tok)).json()
    hit: Any = next(p for p in page["items"] if p["id"] == str(pid))
    assert hit["retired_at"] and hit["last_club_id"] == m.cid
    assert not any(k in str(page) for k in PRIVATE)
    body = m.c.get(f"/v1/players/{pid}/career", headers=auth(m.tok)).json()
    assert body["status"] == "retired" and body["retired_at"]
    assert any(t["kind"] == "retirement" and t["from_club_id"] == m.cid for t in body["transfers"])
