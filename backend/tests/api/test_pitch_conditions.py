# ruff: noqa: F811, F401
"""Pitch and match conditions: the server assigns each fixture's pitch once, before kick-off and balanced across
competitions; both managers (and anyone allowed to see the season) read the same pitch at the same time; the match
is played on exactly that pitch; and the pitch can never be changed afterwards."""
from collections import Counter
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.exc import DBAPIError

from app.domains.leagues.season_run import play_due
from app.domains.match import conditions, live
from tests.api.conftest import auth
from tests.api.test_live_match import _go_live, flag
from tests.api.test_season_play import _get, _started, mk


def _set(engine: Engine, name: str, on: bool) -> None:
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=:on where name=:n"), {"on": on, "n": name})


@pytest.fixture
def pitches(engine: Engine) -> Iterator[None]:
    _set(engine, "pitch_reports", True)
    yield
    _set(engine, "pitch_reports", False)


def test_flag_exists_and_defaults_off(engine: Engine) -> None:
    with engine.begin() as c:
        assert c.execute(text("select enabled from feature_flags where name='pitch_reports'")).scalar_one() is False


def test_every_fixture_gets_a_pitch_both_managers_see(client: TestClient, mk, engine: Engine, pitches) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    views = [_get(m, f"/v1/seasons/{sid}/fixtures") for m in ms]
    assert all(f["pitch"] in conditions.PITCHES for f in views[0])
    for v in views[1:]:
        assert [(f["id"], f["pitch"]) for f in v] == [(f["id"], f["pitch"]) for f in views[0]]
    # each club's calendar agrees with the season list
    by_id = {f["id"]: f["pitch"] for f in views[0]}
    for m in ms:
        for item in _get(m, "/v1/me/calendar"):
            if item["id"] in by_id:
                assert item["pitch"] == by_id[item["id"]]
    # a club plays three league games: all three pitches, or at worst two of one kind
    for m in ms:
        got = Counter(f["pitch"] for f in views[0] if str(m.cid) in (f["home_club_id"], f["away_club_id"]))
        assert max(got.values()) <= 2, got


def test_private_season_pitches_stay_private(client: TestClient, mk, engine: Engine, pitches) -> None:  # type: ignore[no-untyped-def]
    from tests.api.test_leagues import _create
    owner, outsider = mk(), mk()
    sid = _create(owner, vis="private").json()["id"]
    assert outsider.c.get(f"/v1/seasons/{sid}/fixtures", headers=auth(outsider.tok)).status_code == 404


def test_pitch_cannot_change_once_set(client: TestClient, mk, engine: Engine, pitches) -> None:  # type: ignore[no-untyped-def]
    sid, _ms = _started(client, mk, engine, 4)
    with engine.begin() as c:
        fid, p = c.execute(text("select id, pitch from fixtures where season_id=:s limit 1"), {"s": sid}).one()
    other = next(x for x in conditions.PITCHES if x != p)
    with pytest.raises(DBAPIError), engine.begin() as c:
        c.execute(text("update fixtures set pitch=:p where id=:f"), {"p": other, "f": fid})
    with pytest.raises(DBAPIError), engine.begin() as c:
        c.execute(text("update fixtures set pitch=null where id=:f"), {"f": fid})
    with engine.begin() as c:
        c.execute(text("update fixtures set pitch=:p where id=:f"), {"p": p, "f": fid})  # same value is a no-op
        c.execute(text("update fixtures set status=status where id=:f"), {"f": fid})     # other columns still move
        assert c.execute(text("select pitch from fixtures where id=:f"), {"f": fid}).scalar_one() == p
    with pytest.raises(DBAPIError), engine.begin() as c:
        c.execute(text("insert into fixtures (season_id, round, home_club_id, away_club_id, scheduled_at, pitch) "
                       "select season_id, 99, home_club_id, away_club_id, scheduled_at, 'grass' from fixtures "
                       "where id=:f"), {"f": fid})


def test_offline_matches_are_played_on_the_assigned_pitch(client: TestClient, mk, engine: Engine, pitches) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    r = ms[0].c.post(f"/v1/dev/seasons/{sid}/fast-forward", headers=auth(ms[0].tok))
    assert r.status_code == 200, r.text
    with engine.begin() as c:
        rows = c.execute(text("select f.stage, f.pitch fp, m.pitch mp from fixtures f join matches m on m.fixture_id=f.id "
                              "where f.season_id=:s"), {"s": sid}).all()
    assert len(rows) == 7  # six league games and the final
    assert all(r.fp in conditions.PITCHES and r.fp == r.mp for r in rows)


def test_live_match_uses_the_published_pitch(client: TestClient, mk, engine: Engine, flag, pitches) -> None:  # type: ignore[no-untyped-def]
    fid, h, a, _, _ = _go_live(client, mk, engine)
    with engine.begin() as c:
        p = c.execute(text("select pitch from fixtures where id=:f"), {"f": fid}).scalar_one()
        origin = c.execute(text("select origin from match_attempts where fixture_id=:f"), {"f": fid}).scalar_one()
    assert p in conditions.PITCHES and origin["pitch"] == p
    assert _get(h, f"/v1/fixtures/{fid}/live")["toss"]["pitch"] == p
    assert _get(a, f"/v1/fixtures/{fid}/live")["toss"]["pitch"] == p


def test_flag_off_leaves_fixtures_unassigned_and_the_engine_draws(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    assert all(f["pitch"] is None for f in _get(ms[0], f"/v1/seasons/{sid}/fixtures"))
    conditions.assign_pending(engine)
    with engine.begin() as c:
        assert c.execute(text("select count(*) from fixtures where season_id=:s and pitch is not null"),
                         {"s": sid}).scalar_one() == 0


def test_turning_the_flag_on_backfills_upcoming_fixtures_only(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    with engine.begin() as c:
        first = c.execute(text("select id from fixtures where season_id=:s order by scheduled_at, id limit 1"),
                          {"s": sid}).scalar_one()
        c.execute(text("update fixtures set scheduled_at = now() - interval '1 second' where id=:f"), {"f": first})
    play_due(engine)  # played before the flag: the engine drew its own pitch, nothing is published after the fact
    _set(engine, "pitch_reports", True)
    try:
        assert conditions.assign_pending(engine) >= 5  # other tests' seasons share this database
        assert conditions.assign_pending(engine) == 0  # idempotent
        fx = {f["id"]: f["pitch"] for f in _get(ms[1], f"/v1/seasons/{sid}/fixtures")}
        assert fx[str(first)] is None
        assert sum(p in conditions.PITCHES for p in fx.values()) == 5
    finally:
        _set(engine, "pitch_reports", False)


def test_conditions_rules_are_published(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    r = m.c.get("/v1/rules/conditions", headers=auth(m.tok))
    assert r.status_code == 200, r.text
    body = r.json()
    assert [p["key"] for p in body["pitches"]] == ["balanced", "pace", "spin"]
    assert body["assigned_before_kickoff"] is False
    assert body["toss"] and body["surface_note"]
    _set(engine, "pitch_reports", True)
    try:
        assert m.c.get("/v1/rules/conditions", headers=auth(m.tok)).json()["assigned_before_kickoff"] is True
    finally:
        _set(engine, "pitch_reports", False)
