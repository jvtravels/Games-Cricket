# ruff: noqa: F811, F401
"""Spec 18 post-match analysis (policy analysis-v1): every figure reconciles with the stored result, only the two
clubs can read it, each club sees only its own tactics, nothing private (seed, origin, opponent intents) leaves the
server, and completed matches stay listed and readable afterwards."""
import json
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.leagues.season_run import play_due
from app.domains.match import live
from tests.api.conftest import auth
from tests.api.test_engine_v8_wiring import _first_due, _league, _set
from tests.api.test_engine_v9_wiring import v9
from tests.api.test_live_match import _due, _go_live, flag
from tests.api.test_season_play import mk


def _played(client: TestClient, mk, engine: Engine) -> tuple[Any, Any, Any, list[Any]]:  # type: ignore[no-untyped-def]
    sid, ms = _league(client, mk, engine, impact_player=False)
    f = _first_due(engine, sid)
    play_due(engine)
    home = next(m for m in ms if m.cid == str(f.h))
    away = next(m for m in ms if m.cid == str(f.a))
    return f, home, away, ms


def _get(m: Any, path: str) -> Any:
    return m.c.get(path, headers=auth(m.tok))


def _check_reconciles(engine: Engine, fid: Any, a: dict[str, Any]) -> None:
    with engine.begin() as c:
        row = c.execute(text("select home_runs, home_wickets, away_runs, away_wickets, winner_club_id "
                             "from matches where fixture_id=:f"), {"f": fid}).one()
        potm = c.execute(text("select player_id from player_match_stats where fixture_id=:f and potm"),
                         {"f": fid}).scalar()
    assert a["detail"] == "full" and a["policy"] == "analysis-v1"
    assert len(a["innings"]) == 2
    totals = {(i["runs"], i["wickets"]) for i in a["innings"]}
    assert totals == {(row.home_runs, row.home_wickets), (row.away_runs, row.away_wickets)}
    assert a["summary"]["winner_club_id"] == (None if row.winner_club_id is None else str(row.winner_club_id))
    for i in a["innings"]:
        ex = i["extras_detail"]
        assert ex["wides"] + ex["no_balls"] + ex["byes"] + ex["leg_byes"] == i["extras"]
        # every run is either off the bat or an extra
        assert sum(b["runs"] for b in i["batters"]) + i["extras"] == i["runs"]
        # bowlers are charged everything except byes and leg byes
        assert sum(b["runs"] for b in i["bowlers"]) + ex["byes"] + ex["leg_byes"] == i["runs"]
        assert sum(b["wides"] for b in i["bowlers"]) >= 0 and sum(b["balls"] for b in i["bowlers"]) == i["balls"]
        assert sum(p["runs"] for p in i["phases"]) == i["runs"]
        assert sum(p["wickets"] for p in i["phases"]) == i["wickets"]
        assert sum(p["balls"] for p in i["phases"]) == i["balls"]
        assert i["progression"][-1]["total"] == i["runs"] and i["progression"][-1]["total_wickets"] == i["wickets"]
        assert sum(o["runs"] for o in i["progression"]) == i["runs"]
        assert len(i["fall_of_wickets"]) == i["wickets"]
        assert [w["wicket"] for w in i["fall_of_wickets"]] == list(range(1, i["wickets"] + 1))
        assert sum(p["runs"] for p in i["partnerships"]) == i["runs"]
        assert sum(p["balls"] for p in i["partnerships"]) == i["balls"]
        for b in i["batters"]:
            assert b["strike_rate"] == (round(b["runs"] * 100 / b["balls"], 1) if b["balls"] else None)
    chase = a["innings"][1]
    assert all(o.get("required_rate") is None for o in a["innings"][0]["progression"])
    assert chase["target"] == a["innings"][0]["runs"] + 1
    assert a["summary"]["player_of_the_match"] is None or a["summary"]["player_of_the_match"]["id"] == str(potm)
    if potm is not None:
        assert a["summary"]["player_of_the_match"]["rubric"] == "awards-v1"
    for t in a["turning_points"]:
        assert t["runs"] >= 15 or t["wickets"] >= 2


def _no_secrets(body: str, engine: Engine, fid: Any) -> None:
    with engine.begin() as c:
        seed = c.execute(text("select seed from matches where fixture_id=:f"), {"f": fid}).scalar_one()
    assert seed not in body and '"origin"' not in body and '"seed"' not in body
    assert "bat_intent" not in body and "bowl_intent" not in body


def test_auto_match_analysis_reconciles_and_is_private(client: TestClient, mk, engine: Engine, v9) -> None:  # type: ignore[no-untyped-def]
    f, home, away, _ms = _played(client, mk, engine)
    r = _get(home, f"/v1/fixtures/{f.id}/analysis")
    assert r.status_code == 200, r.text
    a = r.json()
    _check_reconciles(engine, f.id, a)
    _no_secrets(r.text, engine, f.id)
    # Each club sees only its own tactics: batting overs when it batted, bowling overs when it bowled.
    mine = a["tactics"]
    home_bat = next(i for i in a["innings"] if i["batting_club_id"] == str(f.h))
    bat_overs = [o for o in mine["overs"] if o["role"] == "bat"]
    bowl_overs = [o for o in mine["overs"] if o["role"] == "bowl"]
    assert len(bat_overs) == len(home_bat["progression"])
    home_bowlers = {b["name"] for i in a["innings"] if i["batting_club_id"] == str(f.a) for b in i["bowlers"]}
    assert all(o["bowler"] in home_bowlers for o in bowl_overs)
    assert sum(g["overs"] for g in mine["by_intent"]) == len(mine["overs"])
    # Individual review lists only the viewer's own players.
    with engine.begin() as c:
        clubs = {str(r.player_id): str(r.club_id) for r in c.execute(
            text("select player_id, club_id from player_match_stats where fixture_id=:f"), {"f": f.id})}
    assert a["players"] and all(clubs[p["id"]] == str(f.h) for p in a["players"])
    ra = _get(away, f"/v1/fixtures/{f.id}/analysis").json()
    assert ra["players"] and all(clubs[p["id"]] == str(f.a) for p in ra["players"])
    assert [o["role"] for o in ra["tactics"]["overs"]].count("bat") == len(
        next(i for i in a["innings"] if i["batting_club_id"] == str(f.a))["progression"])
    # Strengths and weaknesses are phase facts from both innings, signed from the viewer's side.
    assert [d["phase"] for d in a["phase_edges"]] == ["powerplay", "middle", "death"]
    for d, e in zip(a["phase_edges"], ra["phase_edges"], strict=True):
        assert d["run_margin"] == -e["run_margin"] and d["you"] == e["them"]


def test_only_the_two_clubs_can_read_it_and_only_when_finished(client: TestClient, mk, engine: Engine, v9) -> None:  # type: ignore[no-untyped-def]
    f, home, _away, ms = _played(client, mk, engine)
    outsider = next(m for m in ms if m.cid not in (str(f.h), str(f.a)))
    assert _get(outsider, f"/v1/fixtures/{f.id}/analysis").status_code == 404
    with engine.begin() as c:
        nxt = c.execute(text("select id from fixtures where season_id=(select season_id from fixtures where id=:f) "
                             "and status='scheduled' and (home_club_id=:h or away_club_id=:h) limit 1"),
                        {"f": f.id, "h": f.h}).scalar_one()
    assert _get(home, f"/v1/fixtures/{nxt}/analysis").status_code == 409


def test_history_lists_completed_matches_newest_first(client: TestClient, mk, engine: Engine, v9) -> None:  # type: ignore[no-untyped-def]
    f, home, _away, ms = _played(client, mk, engine)
    r = _get(home, "/v1/me/matches")
    assert r.status_code == 200, r.text
    rows = r.json()
    assert [x["id"] for x in rows][:1] == [str(f.id)]
    assert rows[0]["analysis"] == "full" and rows[0]["home_score"] and rows[0]["league_name"]
    outsider = next(m for m in ms if m.cid not in (str(f.h), str(f.a)))
    assert str(f.id) not in {x["id"] for x in _get(outsider, "/v1/me/matches").json()}
    assert _get(home, "/v1/me/matches?limit=0").status_code == 422


def test_match_without_replay_origin_falls_back_to_stored_totals(client: TestClient, mk, engine: Engine, v9) -> None:  # type: ignore[no-untyped-def]
    f, home, _away, _ = _played(client, mk, engine)
    with engine.begin() as c:  # a match recorded before origins were kept (results are immutable: test-only bypass)
        c.execute(text("set local session_replication_role = replica"))
        c.execute(text("update matches set origin=null where fixture_id=:f"), {"f": f.id})
        runs = c.execute(text("select home_runs + away_runs from matches where fixture_id=:f"), {"f": f.id}).scalar()
    r = _get(home, f"/v1/fixtures/{f.id}/analysis")
    assert r.status_code == 200, r.text
    a = r.json()
    assert a["detail"] == "totals"
    assert sum(i["runs"] for i in a["innings"]) == runs
    assert all(i["batters"] for i in a["innings"]) and all(i["bowlers"] for i in a["innings"])
    assert all(len(i["phases"]) == 3 for i in a["innings"])
    assert a["turning_points"] == [] and a["innings"][0]["partnerships"] == []
    assert _get(home, "/v1/me/matches").json()[0]["analysis"] == "totals"


def test_live_match_analysis_includes_own_decisions(client: TestClient, mk, engine: Engine, flag, v9) -> None:  # type: ignore[no-untyped-def]
    fid, h, _a, out1, _ = _go_live(client, mk, engine)
    for _ in range(80):
        _due(engine, fid)
        live.live_due(engine)
        with engine.begin() as c:
            if c.execute(text("select status from match_attempts where fixture_id=:f"),
                         {"f": fid}).scalar_one() == "complete":
                break
    r = _get(h, f"/v1/fixtures/{fid}/analysis")
    assert r.status_code == 200, r.text
    _check_reconciles(engine, fid, r.json())
    _no_secrets(r.text, engine, fid)
    assert _get(out1, f"/v1/fixtures/{fid}/analysis").status_code == 404
