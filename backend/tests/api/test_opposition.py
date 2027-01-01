"""Opposition analysis (section 12): phase and pace/spin splits, the report, and the rule that an opponent's
playing XI, order, plans and skills are never shared."""

import json
import uuid
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.clubs.service import create_club
from app.domains.match import live
from app.domains.opposition import splits
from tests.api import test_live_match, test_season_play
from tests.api.conftest import auth
from tests.api.test_season_play import _get, _started

mk = test_season_play.mk  # the shared club-maker fixture

# Keys that would reveal a selection, a plan, a skill sheet or a secret. None may appear anywhere in the report.
BANNED_KEYS = {
    "xi",
    "bench",
    "order",
    "slot",
    "batting_order",
    "captain",
    "captain_id",
    "keeper",
    "keeper_id",
    "lineup",
    "lineups",
    "preset",
    "plan",
    "bat_plan",
    "bowl_plan",
    "bowl_phases",
    "tactics",
    "impact",
    "likely_xi",
    "seed",
    "potential",
    "retire_age",
    "growth",
    "fielding",
    "pace_handling",
    "spin_handling",
    "power",
    "accuracy",
    "composure",
    "form",
    "specialisations",
    "email",
    "balance",
    "purse",
    "roster_version",
}
PLAYER_KEYS = {
    "id",
    "name",
    "role",
    "age",
    "rating",
    "bowling_style",
    "matches",
    "innings",
    "runs",
    "strike_rate",
    "average",
    "wickets",
    "economy",
    "bowl_balls",
    "basis",
}


def _keys(o: Any) -> set[str]:
    if isinstance(o, dict):
        return set(o) | {k for v in o.values() for k in _keys(v)}
    if isinstance(o, list):
        return {k for v in o for k in _keys(v)}
    return set()


def _ev(inn: int, ball: int, bowler: str, outcome: Any, runs: int, wkts: int) -> dict[str, Any]:
    return {
        "type": "delivery",
        "innings": inn,
        "ball": ball,
        "batter": "b",
        "bowler": bowler,
        "outcome": outcome,
        "runs": runs,
        "wickets": wkts,
    }


def test_tally_splits_by_phase_kind_and_ignores_super_over() -> None:
    s = {
        "innings": [
            {"bat": 0},
            {"bat": 1},
            {"bat": 1},
            {"bat": 0},
        ],  # innings 3 and 4 are a super over
        "events": [
            _ev(1, 1, "p", 4, 4, 0),
            _ev(1, 1, "p", "wide", 5, 0),  # wide: no ball counted
            _ev(1, 36, "s", 0, 5, 0),  # ball 36 = over 6 (powerplay)
            _ev(1, 37, "s", "W", 5, 1),  # ball 37 = over 7 (middle)
            _ev(1, 90, "s", "wide", 6, 1),  # 15 overs done: wide is death
            _ev(1, 91, "p", 6, 12, 1),
            {"type": "impact", "side": 0},
            _ev(2, 1, "x", 1, 1, 0),  # unknown bowler kind
            _ev(3, 1, "p", 6, 6, 0),
            _ev(4, 1, "p", 6, 6, 0),
        ],
    }
    t = splits.tally(s, {"p": "pace", "s": "spin"})
    assert t[(0, "powerplay", "pace")] == {
        "balls": 1,
        "runs": 5,
        "wickets": 0,
        "boundaries": 1,
        "dots": 0,
    }
    assert t[(0, "powerplay", "spin")] == {
        "balls": 1,
        "runs": 0,
        "wickets": 0,
        "boundaries": 0,
        "dots": 1,
    }
    assert t[(0, "middle", "spin")] == {
        "balls": 1,
        "runs": 0,
        "wickets": 1,
        "boundaries": 0,
        "dots": 1,
    }
    assert t[(0, "death", "spin")] == {
        "balls": 0,
        "runs": 1,
        "wickets": 0,
        "boundaries": 0,
        "dots": 0,
    }
    assert t[(0, "death", "pace")] == {
        "balls": 1,
        "runs": 6,
        "wickets": 0,
        "boundaries": 1,
        "dots": 0,
    }
    assert t[(1, "powerplay", "unknown")]["runs"] == 1
    assert len(t) == 6  # the super over added nothing


def _season(client: TestClient, mk, engine: Engine) -> tuple[str, list[Any]]:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    r = ms[0].c.post(f"/v1/dev/seasons/{sid}/fast-forward", headers=auth(ms[0].tok))
    assert r.status_code == 200, r.text
    return sid, ms


def test_splits_match_the_scorecard_and_are_recorded_once(
    client: TestClient, mk, engine: Engine
) -> None:  # type: ignore[no-untyped-def]
    sid, _ = _season(client, mk, engine)
    with engine.connect() as c:
        rows = (
            c.execute(
                text(
                    "select f.id, f.home_club_id h, f.away_club_id a, m.home_runs, m.away_runs, m.home_wickets, "
                    "m.away_wickets, m.home_balls, m.away_balls from fixtures f join matches m on m.fixture_id=f.id "
                    "where f.season_id=:s and m.outcome <> 'no_contest'"
                ),
                {"s": sid},
            )
            .mappings()
            .all()
        )
        assert rows
        for m in rows:
            for club, runs, wk, balls in (
                (m["h"], m["home_runs"], m["home_wickets"], m["home_balls"]),
                (m["a"], m["away_runs"], m["away_wickets"], m["away_balls"]),
            ):
                t = c.execute(
                    text(
                        "select sum(runs), sum(wickets), sum(balls) from match_phase_splits "
                        "where fixture_id=:f and club_id=:c"
                    ),
                    {"f": m["id"], "c": club},
                ).one()
                assert (t[0], t[1]) == (runs, wk), (m["id"], t, runs, wk)
                if wk < 10:
                    assert t[2] == balls
    # A replay of the capture for a recorded fixture adds and changes nothing.
    f = rows[0]
    with engine.begin() as c:
        before = c.execute(
            text("select * from match_phase_splits where fixture_id=:f order by 2,6,7"),
            {"f": f["id"]},
        ).all()
        fx = c.execute(text("select * from fixtures where id=:f"), {"f": f["id"]}).mappings().one()
        fake = {
            "innings": [{"bat": 0}, {"bat": 1}],
            "events": [_ev(1, 1, str(uuid.uuid4()), 6, 6, 0)],
        }
        splits.record(c, fx, fake)
        after = c.execute(
            text("select * from match_phase_splits where fixture_id=:f order by 2,6,7"),
            {"f": f["id"]},
        ).all()
    assert before == after


def test_report_never_reveals_or_reflects_the_opponents_selection(
    client: TestClient, mk, engine: Engine
) -> None:  # type: ignore[no-untyped-def]
    _, ms = _season(client, mk, engine)
    me, them = ms[0], ms[1]
    path = f"/v1/clubs/{them.cid}/analysis"
    r = me.c.get(path, headers=auth(me.tok))
    assert r.status_code == 200, r.text
    rep = r.json()
    assert not (_keys(rep) & BANNED_KEYS), _keys(rep) & BANNED_KEYS
    assert rep["club"]["id"] == str(them.cid) and rep["club"]["is_me"] is False
    assert rep["sample"]["matches"] >= 3 and "recommendations" not in rep
    assert [p["phase"] for p in rep["phases"]] == ["powerplay", "middle", "death"]
    assert sum(p["batting"]["balls"] for p in rep["phases"]) == rep["vs_pace"]["balls"] + rep[
        "vs_spin"
    ]["balls"] + _unknown_balls(engine, them.cid)
    assert rep["head_to_head"]["played"] >= 1
    assert 1 <= len(rep["key_batters"]) <= 3 and 1 <= len(rep["key_bowlers"]) <= 3
    assert any(p["basis"] == "matches" for p in rep["key_batters"])
    assert set(rep["key_batters"][0]) == PLAYER_KEYS  # public identity and scorecard figures only

    # The opponent reorders its XI, changes its bench and its plans: the report must not move at all.
    lu = _get(them, "/v1/club/lineup")
    xi = list(reversed(lu["xi"]))
    assert (
        them.c.put(
            "/v1/club/lineup",
            json={"expected_roster_version": lu["roster_version"], "xi": xi, "bench": lu["bench"]},
            headers=auth(them.tok, them.key()),
        ).status_code
        == 200
    )
    v = _get(them, "/v1/club/tactics")["version"]
    them.c.put(
        "/v1/club/tactics",
        json={"expected_version": v, "bat_plan": "attack", "bowl_plan": "safe"},
        headers=auth(them.tok, them.key()),
    )
    assert me.c.get(path, headers=auth(me.tok)).json() == rep
    # Nothing in it names a player in XI order, and no bench player is singled out as "left out".
    raw = json.dumps(rep).lower()
    assert "bench" not in raw and "playing xi" not in raw and "likely" not in raw


def _unknown_balls(engine: Engine, club: Any) -> int:
    with engine.connect() as c:
        return int(
            c.execute(
                text(
                    "select coalesce(sum(balls),0) from match_phase_splits where club_id=:c and vs_kind='unknown' and "
                    "fixture_id in (select fixture_id from match_phase_splits where club_id=:c or opponent_club_id=:c "
                    "group by fixture_id order by max(played_at) desc, fixture_id limit 10)"
                ),
                {"c": club},
            ).scalar_one()
        )


def test_report_for_a_new_club_is_empty_but_honest(client: TestClient, mk) -> None:  # type: ignore[no-untyped-def]
    me, them = mk(), mk()
    r = me.c.get(f"/v1/clubs/{them.cid}/analysis", headers=auth(me.tok))
    assert r.status_code == 200, r.text
    rep = r.json()
    assert rep["sample"]["matches"] == 0 and rep["recent"] == []
    assert "recommendations" not in rep  # no advice on how to play them, only facts
    assert all(p["phase"] and p["batting"]["balls"] == 0 for p in rep["phases"])
    assert rep["overview"]["squad_size"] >= 11
    assert sum(x["count"] for x in rep["overview"]["roles"]) == rep["overview"]["squad_size"]
    assert all(p["basis"] == "rating" for p in rep["key_batters"] + rep["key_bowlers"])
    ratings = [p["rating"] for p in rep["key_batters"]]
    assert ratings == sorted(ratings, reverse=True)
    assert not (_keys(rep) & BANNED_KEYS)


def test_report_needs_a_known_public_club(client: TestClient, mk) -> None:  # type: ignore[no-untyped-def]
    me = mk()
    assert me.c.get(f"/v1/clubs/{uuid.uuid4()}/analysis", headers=auth(me.tok)).status_code == 404
    assert client.get(f"/v1/clubs/{me.cid}/analysis").status_code == 401


def test_host_clubs_can_be_scouted_but_keep_their_selection_private(
    client: TestClient, mk, engine: Engine
) -> None:  # type: ignore[no-untyped-def]
    """Host clubs fill most leagues, so managers must be able to scout them. Their club page stays hidden."""
    me = mk()
    with engine.begin() as c:
        acct = c.execute(text("insert into accounts (status) values ('onboarding') returning id")).scalar_one()
        host = create_club(c, acct, f"Testville {uuid.uuid4().int % 10**12:012d} Hosts", "Pune")
        c.execute(text("update clubs set is_platform=true where id=:c"), {"c": host["id"]})
    r = me.c.get(f"/v1/clubs/{host['id']}/analysis", headers=auth(me.tok))
    assert r.status_code == 200, r.text
    rep = r.json()
    assert rep["overview"]["squad_size"] >= 11
    assert not (_keys(rep) & BANNED_KEYS), _keys(rep) & BANNED_KEYS
    assert me.c.get(f"/v1/clubs/{host['id']}/public", headers=auth(me.tok)).status_code == 404


def test_lobby_and_desk_never_carry_the_opponents_selection(
    client: TestClient, mk, engine: Engine
) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    me = ms[0]
    desk = _get(me, "/v1/home/desk")
    nxt = desk["next_match"]
    assert nxt and nxt["opponent_id"]
    them = next(m for m in ms if str(m.cid) == nxt["opponent_id"])
    fixtures = _get(me, f"/v1/seasons/{sid}/fixtures")  # what the fixture lobby (s29) reads
    assert not (_keys(fixtures) & BANNED_KEYS) and not (_keys(nxt) & BANNED_KEYS)
    lu = _get(them, "/v1/club/lineup")
    assert (
        them.c.put(
            "/v1/club/lineup",
            json={
                "expected_roster_version": lu["roster_version"],
                "xi": list(reversed(lu["xi"])),
                "bench": lu["bench"],
            },
            headers=auth(them.tok, them.key()),
        ).status_code
        == 200
    )
    assert _get(me, f"/v1/seasons/{sid}/fixtures") == fixtures
    assert _get(me, "/v1/home/desk")["next_match"] == nxt
    # None of the opponent's player ids appear in what I can see before the match.
    their_ids = set(lu["xi"]) | set(lu["bench"])
    raw = json.dumps([fixtures, nxt])
    assert not any(pid in raw for pid in their_ids)


live_flag = test_live_match.flag  # the live_matches flag fixture


def test_a_live_match_records_splits_once_and_they_match_the_scorecard(
    client: TestClient, mk, engine: Engine, live_flag
) -> None:  # type: ignore[no-untyped-def]
    fid, h, a, _, _ = test_live_match._go_live(client, mk, engine)
    with engine.connect() as c:  # nothing is written while the match is still live
        assert c.execute(text("select count(*) from match_phase_splits where fixture_id=:f"), {"f": fid}).scalar_one() == 0
    for _ in range(80):
        test_live_match._due(engine, fid)
        live.live_due(engine)
        with engine.connect() as c:
            st = c.execute(text("select status from match_attempts where fixture_id=:f"), {"f": fid}).scalar_one()
        if st == "complete":
            break
    assert st == "complete"
    with engine.connect() as c:
        m = c.execute(text("select * from matches where fixture_id=:f"), {"f": fid}).mappings().one()
        assert m["mode"] == "live"
        for club, runs, wk in ((h.cid, m["home_runs"], m["home_wickets"]), (a.cid, m["away_runs"], m["away_wickets"])):
            t = c.execute(
                text("select sum(runs), sum(wickets) from match_phase_splits where fixture_id=:f and club_id=:c"),
                {"f": fid, "c": club},
            ).one()
            assert (t[0], t[1]) == (runs, wk)
        n = c.execute(text("select count(*) from match_phase_splits where fixture_id=:f"), {"f": fid}).scalar_one()
    with engine.begin() as c:  # a second advance after completion writes nothing more
        assert live.advance(c, uuid.UUID(fid)) == "skipped"
    with engine.connect() as c:
        assert c.execute(text("select count(*) from match_phase_splits where fixture_id=:f"), {"f": fid}).scalar_one() == n
