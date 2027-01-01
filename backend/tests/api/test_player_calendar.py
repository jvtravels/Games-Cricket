"""Global ageing calendar (aging-calendar-v1) and career phases (career-phases-v1).

Every player ages at the same game-year boundary, exactly once per year, whatever day they were created;
the engine's ageing maths is untouched. Phases are labels for the engine's own curve, and a regression
test pins them to every engine version's numbers."""
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.players import calendar
from app.domains.players.aging import age_due
from app.engine.v3 import engine as v3
from app.engine.v4 import engine as v4
from app.engine.v5 import engine as v5
from app.engine.v6 import engine as v6
from app.engine.v7 import engine as v7
from tests.api import test_season_play
from tests.api.conftest import auth

mk = test_season_play.mk  # the shared club-maker fixture

ENGINES = (v3, v4, v5, v6, v7)
YEAR = f"{calendar.year_sql('now()')}"


def _now_year(c: Any) -> int:
    return int(c.execute(text(f"select {YEAR}"), calendar.sql_params()).scalar_one())


def _players(engine: Engine, club: str, n: int) -> list[uuid.UUID]:
    with engine.begin() as c:
        return [r.id for r in c.execute(text(
            "select id from players where club_id=:c and not nontradable order by id limit :n"),
            {"c": club, "n": n})]


def _state(engine: Engine, ids: list[uuid.UUID]) -> dict[uuid.UUID, tuple[int, int]]:
    with engine.begin() as c:
        return {r.id: (r.age, r.age_year) for r in c.execute(text(
            "select id, age, age_year from players where id = any(:i)"), {"i": ids})}


@pytest.mark.parametrize("age", range(15, 46))
def test_phases_match_every_engine(age: int) -> None:
    """Development = training still earns >= 100 points; decline = the ageing step lowers attributes."""
    for e in ENGINES:
        assert (calendar.phase(age) == "development") == (e.training_points(age) >= 100), (e.__name__, age)
        p = {"age": age - 1, "role": "Batter", "power": 50, "fielding": 50, "bowling": 50, "batting": 50,
             "last_age_cycle": 0}
        e.age_player(p, 1)
        assert p["age"] == age
        assert (calendar.phase(age) == "decline") == (p["power"] < 50), (e.__name__, age)
    assert calendar.phase(age, retired=True) == "retired"


def test_next_ageing_is_the_next_shared_boundary() -> None:
    ep, d = calendar.AGING.epoch, timedelta(days=calendar.AGING.year_days)
    assert calendar.game_year_at(ep) == 0 and calendar.game_year_at(ep - timedelta(seconds=1)) == -1
    assert calendar.next_ageing_at(ep) == ep + d
    assert calendar.next_ageing_at(ep + d - timedelta(seconds=1)) == ep + d
    assert calendar.next_ageing_at(ep + d) == ep + 2 * d
    # the Python and SQL calendars agree
    when = datetime(2030, 7, 1, 12, tzinfo=UTC)
    assert calendar.game_year_at(when) == (when - ep).days // calendar.AGING.year_days


def test_everyone_ages_together_once_per_year(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b = mk(), mk()
    ids = _players(engine, a.cid, 3) + _players(engine, b.cid, 3)
    with engine.begin() as c:
        y = _now_year(c)
        # Created on very different days this year: none is due until the shared boundary.
        for i, pid in enumerate(ids):
            c.execute(text("update players set age_year = null, retire_age = 60, starter_lock_until = null, "
                           "created_at = now() - make_interval(days => :k) where id = :p"),
                      {"k": i * 7 % 60, "p": pid})
    created_this_year = [pid for pid, (_, yr) in _state(engine, ids).items() if yr is None]
    before = _state(engine, ids)
    age_due(engine, limit=1000)
    # Nobody created within this game year has aged (the boundary has not come yet).
    with engine.begin() as c:
        same_year = {r.id for r in c.execute(text(
            f"select id from players where id = any(:i) and {calendar.year_sql('created_at')} = {YEAR}"),
            {"i": ids, **calendar.sql_params()})}
    after = _state(engine, ids)
    assert all(after[p][0] == before[p][0] for p in same_year)
    assert created_this_year

    # The boundary passes for everyone at once: each player ages exactly once, however old their record is.
    with engine.begin() as c:
        c.execute(text("update players set age_year = :y where id = any(:i)"), {"y": y - 1, "i": ids})
    before = _state(engine, ids)
    age_due(engine, limit=1000)
    age_due(engine, limit=1000)  # replay: nobody ages twice in one game year
    after = _state(engine, ids)
    assert all(after[p] == (before[p][0] + 1, y) for p in ids)


def test_catch_up_one_year_per_pass(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    pid = _players(engine, m.cid, 1)[0]
    with engine.begin() as c:
        y = _now_year(c)
        c.execute(text("update players set age_year = :y, retire_age = 60, starter_lock_until = null "
                       "where id = :p"), {"y": y - 3, "p": pid})
    start = _state(engine, [pid])[pid][0]
    for _ in range(5):
        age_due(engine, limit=1000)
    assert _state(engine, [pid])[pid] == (start + 3, y)


def test_career_shows_phase_and_next_ageing(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    pid = _players(engine, m.cid, 1)[0]
    with engine.begin() as c:
        c.execute(text("update players set age = 27 where id = :p"), {"p": pid})
    r = m.c.get(f"/v1/players/{pid}/career", headers=auth(m.tok))
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["phase"] == "prime" and body["phase_policy"] == calendar.PHASES.version
    nxt = datetime.fromisoformat(body["next_ageing_at"])
    assert nxt == calendar.next_ageing_at(datetime.now(UTC))
    assert "retire_age" not in r.text and "potential" not in r.text
