# ruff: noqa: F811, F401
"""A match records its engine version at start and replays with it; the engine_v4 flag affects only new matches."""
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.match import live
from tests.api.test_live_match import _due, _go_live, flag
from tests.api.test_season_play import _get, _started, mk


def _set(engine: Engine, name: str, on: bool) -> None:
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=:o where name=:n"), {"o": on, "n": name})


def _finish(engine: Engine, fid: str) -> None:
    for _ in range(80):
        with engine.begin() as c:
            st = c.execute(text("select status from match_attempts where fixture_id=:f"), {"f": fid}).scalar_one()
        if st != "live":
            return
        _due(engine, fid)
        live.live_due(engine)
    raise AssertionError("match did not finish")


def _version(engine: Engine, fid: str) -> tuple[str, str | None]:
    with engine.begin() as c:
        a = c.execute(text("select engine_version from match_attempts where fixture_id=:f"), {"f": fid}).scalar_one()
        m = c.execute(text("select engine_version from matches where fixture_id=:f"), {"f": fid}).scalar()
    return a, m


def test_flag_defaults_off_and_new_matches_use_v3(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    with engine.begin() as c:
        assert c.execute(text("select enabled from feature_flags where name='engine_v4'")).scalar_one() is False
    fid, *_ = _go_live(client, mk, engine)
    assert _version(engine, fid)[0] == "v3"


def test_flag_on_starts_v4_and_replays_to_a_v4_result(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    _set(engine, "engine_v4", True)
    try:
        fid, *_ = _go_live(client, mk, engine)
        assert _version(engine, fid)[0] == "v4"
        _finish(engine, fid)
        assert _version(engine, fid) == ("v4", "v4")
    finally:
        _set(engine, "engine_v4", False)


def test_in_flight_match_keeps_v3_after_the_flag_is_turned_on(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    fid, *_ = _go_live(client, mk, engine)
    _set(engine, "engine_v4", True)
    try:
        _finish(engine, fid)
        assert _version(engine, fid) == ("v3", "v3")
    finally:
        _set(engine, "engine_v4", False)


def test_flag_v5_starts_v5_and_wins_over_v4(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    with engine.begin() as c:
        assert c.execute(text("select enabled from feature_flags where name='engine_v5'")).scalar_one() is False
    _set(engine, "engine_v4", True)
    _set(engine, "engine_v5", True)
    try:
        fid, *_ = _go_live(client, mk, engine)
        assert _version(engine, fid)[0] == "v5"
        _finish(engine, fid)
        assert _version(engine, fid) == ("v5", "v5")
    finally:
        _set(engine, "engine_v4", False)
        _set(engine, "engine_v5", False)


def test_engine_v6_flag_is_off_by_default_and_selects_v6_only_when_on(engine: Engine) -> None:
    from app.engine.registry import new_match_version
    with engine.begin() as c:
        assert c.execute(text("select enabled from feature_flags where name='engine_v6'")).scalar_one() is False
        assert new_match_version(c) != "v6"
    _set(engine, "engine_v6", True)
    try:
        with engine.begin() as c:
            assert new_match_version(c) == "v6"
    finally:
        _set(engine, "engine_v6", False)


def test_engine_v7_flag_is_off_by_default_and_wins_over_v6_when_on(engine: Engine) -> None:
    from app.engine.registry import ENGINES, new_match_version
    assert "v7" in ENGINES
    with engine.begin() as c:
        assert c.execute(text("select enabled from feature_flags where name='engine_v7'")).scalar_one() is False
        assert new_match_version(c) != "v7"
    _set(engine, "engine_v6", True)
    _set(engine, "engine_v7", True)
    try:
        with engine.begin() as c:
            assert new_match_version(c) == "v7"
    finally:
        _set(engine, "engine_v7", False)
        _set(engine, "engine_v6", False)
