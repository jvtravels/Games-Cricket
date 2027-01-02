# ruff: noqa: F811, F401
"""Engine v9 wiring: the default-off flag wins over v8, v9 keeps every v8 feature switched on (Impact off per league,
Super Over picks), automatically played v9 matches replay exactly from their private origin, and a live v9 match plays
to the end with either batter run out on the scorecard."""
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.clubs.tactics import v8_enabled
from app.domains.leagues.season_run import play_due
from app.domains.match import live, policy
from app.engine.registry import V8_FEATURES, engine_for, new_match_version
from tests.api.conftest import auth
from tests.api.test_engine_v8_wiring import _create, _first_due, _league, _set
from tests.api.test_live_match import _due, _go_live, flag
from tests.api.test_season_play import _get, mk


@pytest.fixture
def v9(engine: Engine):  # type: ignore[no-untyped-def]
    _set(engine, "engine_v9", True)
    yield
    _set(engine, "engine_v9", False)


def test_flag_is_off_by_default_and_wins_over_v8_when_on(engine: Engine) -> None:
    with engine.begin() as c:
        assert c.execute(text("select enabled from feature_flags where name='engine_v9'")).scalar_one() is False
        assert new_match_version(c) != "v9" and not v8_enabled(c)
    _set(engine, "engine_v8", True)
    _set(engine, "engine_v9", True)
    try:
        with engine.begin() as c:
            assert new_match_version(c) == "v9"
        _set(engine, "engine_v8", False)
        with engine.begin() as c:
            assert new_match_version(c) == "v9" and v8_enabled(c)  # v9 alone turns the v8 features on
    finally:
        _set(engine, "engine_v9", False)
        _set(engine, "engine_v8", False)
    assert V8_FEATURES == ("v8", "v9")


def test_league_without_impact_works_on_v9_alone(client: TestClient, mk, engine: Engine, v9) -> None:  # type: ignore[no-untyped-def]
    r = _create(mk(), impact_player=False)
    assert r.status_code == 201 and r.json()["impact_player"] is False


def test_auto_v9_match_replays_exactly_from_its_private_origin(client: TestClient, mk, engine: Engine, v9) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _league(client, mk, engine, impact_player=False)
    f = _first_due(engine, sid)
    play_due(engine)
    with engine.begin() as c:
        row = c.execute(text("select * from matches where fixture_id=:f"), {"f": f.id}).mappings().one()
        stage = c.execute(text("select stage from fixtures where id=:f"), {"f": f.id}).scalar_one()
    assert row["engine_version"] == "v9" and row["origin"]["impact"] is False
    s = live._build(row["origin"], str(f.id), row["seed"], stage != "league", version="v9")
    policy.play(engine_for("v9"), s)
    ih = next(i for i in s["innings"] if i["bat"] == 0)
    ia = next(i for i in s["innings"] if i["bat"] == 1)
    assert (ih["runs"], ih["wickets"], ia["runs"], ia["wickets"]) == (
        row["home_runs"], row["home_wickets"], row["away_runs"], row["away_wickets"])
    home = next(m for m in ms if m.cid == str(f.h))
    body = home.c.get(f"/v1/fixtures/{f.id}/scorecard", headers=auth(home.tok)).text
    assert '"origin"' not in body and row["seed"] not in body


def test_live_v9_match_plays_to_the_end(client: TestClient, mk, engine: Engine, flag, v9) -> None:  # type: ignore[no-untyped-def]
    fid, h, _a, out1, _ = _go_live(client, mk, engine)
    with engine.begin() as c:
        assert c.execute(text("select engine_version from match_attempts where fixture_id=:f"),
                         {"f": fid}).scalar_one() == "v9"
    st = None
    for _ in range(80):
        _due(engine, fid)
        live.live_due(engine)
        with engine.begin() as c:
            st = c.execute(text("select status from match_attempts where fixture_id=:f"), {"f": fid}).scalar_one()
        if st == "complete":
            break
    assert st == "complete"
    sc: dict[str, Any] = h.c.get(f"/v1/fixtures/{fid}/scorecard", headers=auth(h.tok)).json()
    assert len(sc["innings"]) >= 2 and isinstance(sc["super_overs"], list)
    assert "seed" not in str(sc).lower()
    assert out1.c.get(f"/v1/fixtures/{fid}/scorecard", headers=auth(out1.tok)).status_code == 404
