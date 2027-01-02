# ruff: noqa: F811, F401
"""Engine v8 wiring (spec 16 Phase B): the default-off flag, Impact Player off per league, captains and Super Over
picks reaching the engine, private origins for automatically played matches (replayable), and live matches whose
worker stalls or dies mid-over."""
import copy
import threading
import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.db import run_in_transaction
from app.domains.leagues.schedule import start_due
from app.domains.leagues.season_run import _team, play_due
from app.domains.match import live, policy
from app.engine.registry import engine_for, new_match_version
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr
from tests.api.test_leagues import _create, _post
from tests.api.test_live_match import _cmd, _due, _go_live, flag
from tests.api.test_season_play import _get, mk


def _set(engine: Engine, name: str, on: bool) -> None:
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=:o where name=:n"), {"o": on, "n": name})


@pytest.fixture
def v8(engine: Engine):  # type: ignore[no-untyped-def]
    _set(engine, "engine_v8", True)
    yield
    _set(engine, "engine_v8", False)


def _league(client: TestClient, mk, engine: Engine, **kw: Any) -> tuple[str, list[Mgr]]:  # type: ignore[no-untyped-def]
    owner = mk()
    r = _create(owner, cap=4, **kw)
    assert r.status_code == 201, r.text
    sid = r.json()["id"]
    ms = [owner]
    for _ in range(3):
        m = mk()
        assert _post(m, f"/v1/seasons/{sid}/join").status_code == 200
        ms.append(m)
    with engine.begin() as c:
        c.execute(text("update seasons set starts_at = now() - interval '1 second' where id=:s"), {"s": sid})
    assert start_due(engine) >= 1
    return sid, ms


def _first_due(engine: Engine, sid: str) -> Any:
    with engine.begin() as c:
        f = c.execute(text("select id, home_club_id h, away_club_id a from fixtures where season_id=:s and "
                           "stage='league' order by scheduled_at, id limit 1"), {"s": sid}).one()
        c.execute(text("update fixtures set scheduled_at = now() - interval '1 second' where id=:f"), {"f": f.id})
    return f


def test_flag_is_off_by_default_and_wins_over_v7_when_on(engine: Engine) -> None:
    with engine.begin() as c:
        assert c.execute(text("select enabled from feature_flags where name='engine_v8'")).scalar_one() is False
        assert new_match_version(c) != "v8"
    _set(engine, "engine_v7", True)
    _set(engine, "engine_v8", True)
    try:
        with engine.begin() as c:
            assert new_match_version(c) == "v8"
    finally:
        _set(engine, "engine_v8", False)
        _set(engine, "engine_v7", False)


def test_league_without_impact_needs_v8(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    r = _create(m, impact_player=False)
    assert r.status_code == 422 and "Impact Player" in r.json()["message"]
    r = _create(m)
    assert r.status_code == 201 and r.json()["impact_player"] is True
    _set(engine, "engine_v8", True)
    try:
        r = _create(mk(), impact_player=False)
        assert r.status_code == 201 and r.json()["impact_player"] is False
        assert _get(m, f"/v1/seasons/{r.json()['id']}")["impact_player"] is False
    finally:
        _set(engine, "engine_v8", False)


def test_auto_match_stores_a_private_origin_that_replays_exactly(client: TestClient, mk, engine: Engine, v8) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _league(client, mk, engine, impact_player=False)
    f = _first_due(engine, sid)
    play_due(engine)
    with engine.begin() as c:
        row = c.execute(text("select * from matches where fixture_id=:f"), {"f": f.id}).mappings().one()
        stage = c.execute(text("select stage from fixtures where id=:f"), {"f": f.id}).scalar_one()
    assert row["engine_version"] == "v8" and row["origin"] is not None
    origin = row["origin"]
    assert origin["impact"] is False and set(origin) >= {"home", "away", "plans", "pitch"}
    # Replay from the stored origin alone gives the recorded result.
    eng = engine_for("v8")
    s = live._build(origin, str(f.id), row["seed"], stage != "league", version="v8")
    assert s["impact_enabled"] is False
    policy.play(eng, s)
    ih = next(i for i in s["innings"] if i["bat"] == 0)
    ia = next(i for i in s["innings"] if i["bat"] == 1)
    assert (ih["runs"], ih["wickets"], ia["runs"], ia["wickets"]) == (
        row["home_runs"], row["home_wickets"], row["away_runs"], row["away_wickets"])
    assert all(not t["impact_used"] for t in s["teams"])
    # Private: no participant-facing response carries the origin or the seed.
    home = next(m for m in ms if m.cid == str(f.h))
    body = home.c.get(f"/v1/fixtures/{f.id}/scorecard", headers=auth(home.tok)).text
    assert '"origin"' not in body and row["seed"] not in body


def test_older_engine_ignores_the_league_setting_and_stores_origin(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    _set(engine, "engine_v8", True)
    try:
        sid, _ = _league(client, mk, engine, impact_player=False)
    finally:
        _set(engine, "engine_v8", False)
    f = _first_due(engine, sid)
    play_due(engine)
    with engine.begin() as c:
        row = c.execute(text("select engine_version, origin from matches where fixture_id=:f"), {"f": f.id}).one()
    assert row.engine_version != "v8" and "impact" not in row.origin


def test_captain_reaches_the_engine_team(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    xi = m.c.get("/v1/club/lineup", headers=auth(m.tok)).json()["xi"]
    r = m.c.put("/v1/club/tactics", json={"expected_version": 0, "captain_id": xi[0], "vice_id": xi[1]},
                headers=auth(m.tok, m.key()))
    assert r.status_code == 200
    with engine.connect() as c:
        t = _team(c, uuid.UUID(m.cid))
    assert t is not None and (t["captain_id"], t["vice_id"]) == (xi[0], xi[1])
    s = engine_for("v8").new_match("cap", t, copy.deepcopy(t) | {"id": "B"}, "seed")
    assert s["teams"][0]["captain"] == xi[0]


def test_tactics_super_over_picks_and_captain_effect(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    from app.domains.clubs.tactics import plan_for_engine
    m = mk()
    lu = m.c.get("/v1/club/lineup", headers=auth(m.tok)).json()
    xi, bench = lu["xi"], lu["bench"]
    t0 = m.c.get("/v1/club/tactics", headers=auth(m.tok)).json()
    assert t0["captain_effect"] is False and t0["super_over_active"] is False
    assert t0["super_over"] == {"batters": [], "bowler": None}
    with engine.begin() as c:
        rows = {str(r.id): r for r in c.execute(text("select id, role, bowling from players where club_id=:c"),
                                                  {"c": m.cid})}
        keeper = next(p for p in xi if rows[p].role in ("Batter", "Wicketkeeper"))
        c.execute(text("update players set bowling=10 where id=:p"), {"p": keeper})
    bowler = next(p for p in xi if rows[p].role in ("Fast bowler", "Spinner"))

    def put(v: int, **kw: Any) -> Any:
        return m.c.put("/v1/club/tactics", json={"expected_version": v, **kw}, headers=auth(m.tok, m.key()))
    assert put(0, super_over={"batters": xi[:4]}).status_code == 422
    assert put(0, super_over={"batters": [xi[0], xi[0]]}).status_code == 422
    assert put(0, super_over={"batters": [bench[0]]}).status_code == 422
    assert put(0, super_over={"bowler": keeper}).status_code == 422  # cannot bowl (bowling 10)
    ok = put(0, super_over={"batters": xi[:3], "bowler": bowler})
    assert ok.status_code == 200 and ok.json()["super_over"] == {"batters": xi[:3], "bowler": bowler}
    # Left out: kept. Sent as null: cleared.
    assert put(1, bat_plan="attack").json()["super_over"]["bowler"] == bowler
    with engine.connect() as c:
        assert "super_over" not in plan_for_engine(c, uuid.UUID(m.cid))  # v8 off: never reaches a match
    _set(engine, "engine_v8", True)
    try:
        t = m.c.get("/v1/club/tactics", headers=auth(m.tok)).json()
        assert t["captain_effect"] is True and t["super_over_active"] is True and t["auto_impact_active"] is True
        with engine.connect() as c:
            assert plan_for_engine(c, uuid.UUID(m.cid))["super_over"] == {"batters": xi[:3], "bowler": bowler}
    finally:
        _set(engine, "engine_v8", False)
    assert put(2, super_over=None).json()["super_over"] == {"batters": [], "bowler": None}


def test_live_v8_league_without_impact(client: TestClient, mk, engine: Engine, flag, v8) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _league(client, mk, engine, impact_player=False)
    f = _first_due(engine, sid)
    play_due(engine)
    home = next(m for m in ms if m.cid == str(f.h))
    with engine.begin() as c:
        a = c.execute(text("select engine_version, origin from match_attempts where fixture_id=:f"),
                      {"f": f.id}).one()
    assert a.engine_version == "v8" and a.origin["impact"] is False
    v = home.c.get(f"/v1/fixtures/{f.id}/live", headers=auth(home.tok)).json()
    assert v["impact_player"] is False and v.get("impact") is None
    xi = home.c.get("/v1/club/lineup", headers=auth(home.tok)).json()
    r = _cmd(home, str(f.id), {"over_no": v["over_no"],
                                "impact": {"incoming": xi["bench"][0], "outgoing": xi["xi"][-1]}})
    assert r.status_code == 422 and "without the Impact Player" in r.json()["message"]


# ---- a live match whose worker stalls (spec 16, stalled-worker test) ---------------------------------------

def _overs(engine: Engine, fid: str) -> int:
    with engine.begin() as c:
        return int(c.execute(text("select overs_done from match_attempts where fixture_id=:f"),
                             {"f": fid}).scalar_one())


def test_stalled_worker_catches_up_one_over_at_a_time(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    fid, *_ = _go_live(client, mk, engine)
    with engine.begin() as c:  # the worker was down for an hour: the window is long past
        c.execute(text("update match_attempts set window_ends_at = now() - interval '1 hour' where fixture_id=:f"),
                  {"f": fid})
    n = _overs(engine, fid)
    live.live_due(engine)
    assert _overs(engine, fid) == n + 1  # one over, never a burst of skipped overs
    live.live_due(engine)
    assert _overs(engine, fid) == n + 1  # a fresh window opened: the next call waits for it


def test_two_workers_on_the_same_due_over_apply_it_once(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    fid, *_ = _go_live(client, mk, engine)
    _due(engine, fid)
    n = _overs(engine, fid)
    out: list[str] = []
    gate = threading.Barrier(2)

    def worker() -> None:
        gate.wait()
        out.append(run_in_transaction(engine, lambda c: live.advance(c, uuid.UUID(fid))))
    ts = [threading.Thread(target=worker) for _ in range(2)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    assert sorted(out) == ["advanced", "skipped"]
    assert _overs(engine, fid) == n + 1
    with engine.begin() as c:
        assert c.execute(text("select count(*) from match_overs where fixture_id=:f and over_no=:o"),
                         {"f": fid, "o": n}).scalar_one() == 1


def test_worker_that_dies_mid_over_leaves_no_trace(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    fid, *_ = _go_live(client, mk, engine)
    _due(engine, fid)
    n = _overs(engine, fid)

    class Crash(Exception):
        pass

    def crash(c: Any) -> None:
        live.advance(c, uuid.UUID(fid))
        raise Crash  # the process dies before commit

    with pytest.raises(Crash):
        run_in_transaction(engine, crash)
    assert _overs(engine, fid) == n
    with engine.begin() as c:
        before = c.execute(text("select count(*) from match_overs where fixture_id=:f"), {"f": fid}).scalar_one()
    # The next worker applies that over exactly as the dead one would have.
    with engine.begin() as c:
        s0, _att = live.replay(c, uuid.UUID(fid))
    live.live_due(engine)
    assert _overs(engine, fid) == n + 1
    with engine.begin() as c:
        assert c.execute(text("select count(*) from match_overs where fixture_id=:f"),
                         {"f": fid}).scalar_one() == before + 1
        s1, _ = live.replay(c, uuid.UUID(fid))
    assert len(s1["events"]) > len(s0["events"]) and s1["events"][:len(s0["events"])] == s0["events"]


def test_live_v8_match_plays_to_the_end_with_a_super_over_list(client: TestClient, mk, engine: Engine, flag, v8) -> None:  # type: ignore[no-untyped-def]
    """A whole live match on engine v8 finishes, and its scorecard carries the Super Over list (empty unless a
    playoff tie needed one) without any seed."""
    fid, h, _a, out1, _ = _go_live(client, mk, engine)
    with engine.begin() as c:
        assert c.execute(text("select engine_version from match_attempts where fixture_id=:f"),
                         {"f": fid}).scalar_one() == "v8"
    st = None
    for _ in range(80):
        _due(engine, fid)
        live.live_due(engine)
        with engine.begin() as c:
            st = c.execute(text("select status from match_attempts where fixture_id=:f"), {"f": fid}).scalar_one()
        if st == "complete":
            break
    assert st == "complete"
    sc = h.c.get(f"/v1/fixtures/{fid}/scorecard", headers=auth(h.tok)).json()
    assert len(sc["innings"]) >= 2 and isinstance(sc["super_overs"], list)
    assert "seed" not in str(sc).lower()
    assert out1.c.get(f"/v1/fixtures/{fid}/scorecard", headers=auth(out1.tok)).status_code == 404
