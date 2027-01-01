"""Squad management: validation messages, analysis and recommended XI, saved line-ups, per-league line-ups,
the designated wicketkeeper and phase bowling plans."""
import random
import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.squad import rules
from app.engine.v3 import engine as v3
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr


@pytest.fixture
def mk(client: TestClient, token):  # type: ignore[no-untyped-def]
    def make() -> Mgr:
        t = token()
        r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        assert r.status_code == 201
        return Mgr(client, t, r.json()["id"])
    return make


def _get(m: Mgr, path: str) -> Any:
    r = m.c.get(path, headers=auth(m.tok))
    assert r.status_code == 200, r.text
    return r.json()


def _lineup(m: Mgr) -> Any:
    return _get(m, "/v1/club/lineup")


def _players(engine: Engine, m: Mgr) -> list[dict[str, Any]]:
    with engine.connect() as c:
        rows = c.execute(text("select id, role, name from players where club_id=:c and status='owned'"),
                         {"c": uuid.UUID(m.cid)}).all()
    return [{"id": str(r.id), "role": r.role, "name": r.name} for r in rows]


# --- rules ----------------------------------------------------------------------------------------------------

def test_problems_agree_with_the_engine() -> None:
    """`rules.problems` is empty exactly when the engine accepts the selection."""
    rng = random.Random(11)
    for seed in range(300):
        players = v3.squad(f"p{seed}", seed)  # type: ignore[no-untyped-call]
        ids = [p["id"] for p in players]
        pick = rng.sample(ids, 16)
        xi, bench = pick[:11], pick[11:]
        if seed % 5 == 0:
            xi, bench = v3.default_lineup(players)  # type: ignore[no-untyped-call]
        if seed % 7 == 0:
            bench = [*bench[:4], xi[0]]  # duplicate
        assert (rules.problems(players, xi, bench) == []) == bool(
            v3.valid_xi(players, xi, bench)), (seed, rules.problems(players, xi, bench))  # type: ignore[no-untyped-call]


def test_problems_are_specific() -> None:
    players = v3.squad("x", 1)  # type: ignore[no-untyped-call]
    xi, bench = v3.default_lineup(players)  # type: ignore[no-untyped-call]
    byid = {p["id"]: p for p in players}
    keeper = next(i for i in xi if byid[i]["role"] == "Wicketkeeper")
    spare_bat = next(p["id"] for p in players if p["id"] not in xi and p["id"] not in bench
                     and p["role"] in rules.BATTERS)
    no_keeper = [spare_bat if i == keeper else i for i in xi]
    msg = " ".join(rules.problems(players, no_keeper, bench))
    assert "wicketkeeper" in msg.lower()
    dup = [*xi[:10], xi[0]]
    assert any("only be picked once" in p for p in rules.problems(players, dup, bench))
    assert rules.problems(players, xi[:10], bench)


# --- validation through the API -------------------------------------------------------------------------------

def test_lineup_without_keeper_gets_a_specific_message(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    lu = _lineup(m)
    ps = {p["id"]: p for p in _players(engine, m)}
    keepers = [i for i in lu["xi"] if ps[i]["role"] == "Wicketkeeper"]
    if len(keepers) > 1:
        pytest.skip("starter squad plays two keepers")
    # Swap the keeper for a non-keeper from the bench (the keeper takes their bench place).
    spare = next(i for i in lu["bench"] if ps[i]["role"] != "Wicketkeeper")
    bench = [keepers[0] if i == spare else i for i in lu["bench"]]
    xi = [spare if i == keepers[0] else i for i in lu["xi"]]
    r = m.c.put("/v1/club/lineup", json={"expected_roster_version": lu["roster_version"], "xi": xi, "bench": bench},
                headers=auth(m.tok, m.key()))
    assert r.status_code == 422
    body = r.json()
    assert "wicketkeeper" in str(body).lower()
    assert body["details"]["problems"]


# --- analysis -------------------------------------------------------------------------------------------------

def test_analysis_of_a_starter_squad(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    a = _get(m, "/v1/club/squad/analysis")
    assert a["capacity"] == {"count": 18, "min": 16, "max": 22, "can_sell": True, "can_buy": True}
    assert sum(r["count"] for r in a["roles"]) == 18
    assert sum(r["in_xi"] for r in a["roles"]) == 11
    assert a["lineup_valid"] and a["problems"] == []
    assert len(a["bench"]) == 11
    lu = _lineup(m)
    ps = {p["id"]: p for p in _players(engine, m)}
    keeper_cover = next(b for b in a["bench"] if b["starter"]["role"] == "Wicketkeeper")
    assert keeper_cover["cover"] == "same_role" and keeper_cover["replacement"]["role"] == "Wicketkeeper"
    rec = a["recommended"]
    assert len(rec["xi"]) == 11 and len(rec["bench"]) == 5 and all(p["why"] for p in rec["xi"])
    assert rec["changes"] == {"added": [], "removed": []}  # starter line-up is the engine's default
    assert {p["id"] for p in rec["xi"]} == set(lu["xi"])
    spin = _get(m, "/v1/club/squad/analysis?variant=spin")["recommended"]
    spinners = [p for p in spin["xi"] if ps[p["id"]]["role"] == "Spinner"]
    assert len(spinners) >= 3 and any("your call" in p["why"] for p in spin["xi"])
    pace = _get(m, "/v1/club/squad/analysis?variant=pace")["recommended"]
    assert sum(1 for p in pace["xi"] if ps[p["id"]]["role"] == "Fast bowler") >= 3
    for r in (spin, pace):
        assert v3.valid_xi([{**p, "id": p["id"]} for p in ps.values()], [p["id"] for p in r["xi"]],  # type: ignore[no-untyped-call]
                           [p["id"] for p in r["bench"]])
    assert "pitch" in a["note"].lower()
    assert m.c.get("/v1/club/squad/analysis?variant=yolo", headers=auth(m.tok)).status_code == 422


def test_analysis_flags_one_keeper(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    ps = _players(engine, m)
    lu = _lineup(m)
    spare_keeper = next((p["id"] for p in ps if p["role"] == "Wicketkeeper" and p["id"] not in lu["xi"]), None)
    assert spare_keeper
    with engine.begin() as c:  # the backup keeper leaves (as if sold)
        c.execute(text("delete from lineup_members where player_id=:p"), {"p": spare_keeper})
        c.execute(text("update players set club_id=null, status='released' where id=:p"), {"p": spare_keeper})
    a = _get(m, "/v1/club/squad/analysis")
    codes = {w["code"] for w in a["weaknesses"]}
    assert "one_keeper" in codes
    assert a["capacity"]["count"] == 17


# --- saved line-ups -------------------------------------------------------------------------------------------

def _save(m: Mgr, name: str, **kw: Any) -> Any:
    return m.c.post("/v1/club/lineups", json={"name": name, **kw}, headers=auth(m.tok, m.key()))


def test_presets_crud_and_apply(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    lu = _lineup(m)
    r = _save(m, "  Home   games ")
    assert r.status_code == 201, r.text
    p = r.json()
    assert p["name"] == "Home games" and p["valid"] and p["xi"] == lu["xi"] and p["bench"] == lu["bench"]
    assert _save(m, "home GAMES").status_code == 422  # names are unique, ignoring case
    # A different legal XI: swap one bench player of the same role in.
    ps = {x["id"]: x for x in _players(engine, m)}
    out = next(i for i in lu["xi"] if any(ps[b]["role"] == ps[i]["role"] for b in lu["bench"]))
    inn = next(b for b in lu["bench"] if ps[b]["role"] == ps[out]["role"])
    xi2 = [inn if i == out else i for i in lu["xi"]]
    bench2 = [out if b == inn else b for b in lu["bench"]]
    r2 = _save(m, "Rotation", xi=xi2, bench=bench2)
    assert r2.status_code == 201 and r2.json()["xi"] == xi2
    bad = _save(m, "Broken", xi=[*xi2[:10], xi2[0]], bench=bench2)
    assert bad.status_code == 422 and bad.json()["details"]["problems"]
    for n in range(6):
        assert _save(m, f"Extra {n}").status_code == 201
    assert _save(m, "One too many").status_code == 422  # max 8
    lst = _get(m, "/v1/club/lineups")
    assert len(lst["items"]) == 8 and lst["max"] == 8 and lst["leagues"] == []

    pid = r2.json()["id"]
    stale = m.c.post(f"/v1/club/lineups/{pid}/apply", json={"expected_roster_version": lu["roster_version"] - 1},
                     headers=auth(m.tok, m.key()))
    assert stale.status_code == 409
    ok = m.c.post(f"/v1/club/lineups/{pid}/apply", json={"expected_roster_version": lu["roster_version"]},
                  headers=auth(m.tok, m.key()))
    assert ok.status_code == 200 and ok.json()["roster_version"] == lu["roster_version"] + 1
    assert _lineup(m)["xi"] == xi2

    ren = m.c.patch(f"/v1/club/lineups/{pid}", json={"name": "Away"}, headers=auth(m.tok, m.key()))
    assert ren.status_code == 200 and ren.json()["name"] == "Away" and ren.json()["xi"] == xi2
    half = m.c.patch(f"/v1/club/lineups/{pid}", json={"xi": lu["xi"]}, headers=auth(m.tok, m.key()))
    assert half.status_code == 422
    badx = m.c.patch(f"/v1/club/lineups/{pid}", json={"xi": [*lu["xi"][:10], lu["bench"][0]], "bench":
                     [lu["xi"][10], *lu["bench"][1:]]}, headers=auth(m.tok, m.key()))
    assert badx.status_code in (200, 422)  # legal or not depending on roles; never a 500
    d = m.c.delete(f"/v1/club/lineups/{pid}", headers=auth(m.tok, m.key()))
    assert d.status_code == 200 and len(d.json()["items"]) == 7
    assert m.c.delete(f"/v1/club/lineups/{pid}", headers=auth(m.tok, m.key())).status_code == 404

    other = mk()  # presets are private to their club
    assert other.c.get("/v1/club/lineups", headers=auth(other.tok)).json()["items"] == []
    assert other.c.delete(f"/v1/club/lineups/{p['id']}", headers=auth(other.tok, other.key())).status_code == 404
    foreign = _save(other, "Steal", xi=lu["xi"], bench=lu["bench"])
    assert foreign.status_code == 422


def test_preset_write_is_idempotent(mk) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    k = m.key()
    a = m.c.post("/v1/club/lineups", json={"name": "Once"}, headers=auth(m.tok, k))
    b = m.c.post("/v1/club/lineups", json={"name": "Once"}, headers=auth(m.tok, k))
    assert a.status_code == b.status_code == 201 and a.json()["id"] == b.json()["id"]
    assert len(_get(m, "/v1/club/lineups")["items"]) == 1


# --- per-league line-ups --------------------------------------------------------------------------------------

def _league(m: Mgr) -> tuple[str, str]:
    body = {"name": f"League {uuid.uuid4().int % 10**12:012d}", "visibility": "private", "capacity": 4,
            "timezone": "Asia/Kolkata", "start_minute": 1200}
    r = m.c.post("/v1/leagues", json=body, headers=auth(m.tok, m.key()))
    assert r.status_code == 201, r.text
    return r.json()["id"], r.json()["league_id"]


def test_league_lineup_used_then_falls_back(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    from app.domains.squad.analysis import squad
    from app.domains.squad.presets import lineup_for_match
    m = mk()
    lu = _lineup(m)
    ps = {x["id"]: x for x in _players(engine, m)}
    out = next(i for i in lu["xi"] if any(ps[b]["role"] == ps[i]["role"] for b in lu["bench"]))
    inn = next(b for b in lu["bench"] if ps[b]["role"] == ps[out]["role"])
    xi2 = [inn if i == out else i for i in lu["xi"]]
    bench2 = [out if b == inn else b for b in lu["bench"]]
    pid = _save(m, "League XI", xi=xi2, bench=bench2).json()["id"]

    stranger = str(uuid.uuid4())
    assert m.c.put(f"/v1/club/leagues/{stranger}/lineup", json={"preset_id": pid},
                   headers=auth(m.tok, m.key())).status_code == 404
    sid, lid = _league(m)
    lst = _get(m, "/v1/club/lineups")
    assert [x["league_id"] for x in lst["leagues"]] == [lid] and lst["leagues"][0]["preset_id"] is None
    r = m.c.put(f"/v1/club/leagues/{lid}/lineup", json={"preset_id": pid}, headers=auth(m.tok, m.key()))
    assert r.status_code == 200
    assert r.json()["leagues"][0]["preset_id"] == pid
    assert next(i for i in r.json()["items"] if i["id"] == pid)["leagues"][0]["league_id"] == lid

    club = uuid.UUID(m.cid)
    with engine.begin() as c:
        assert lineup_for_match(c, club, uuid.UUID(sid), squad(c, club)) == (xi2, bench2)
        assert lineup_for_match(c, club, None, squad(c, club)) == (lu["xi"], lu["bench"])  # friendlies
    # The preset's extra player leaves the club: the main line-up plays and the manager is told.
    with engine.begin() as c:
        c.execute(text("update lineup_presets set xi = array_replace(xi, cast(:a as uuid), cast(:b as uuid)) "
                       "where id=:p"), {"a": inn, "b": str(uuid.uuid4()), "p": pid})
    with engine.begin() as c:
        assert lineup_for_match(c, club, uuid.UUID(sid), squad(c, club)) == (lu["xi"], lu["bench"])
    inbox = _get(m, "/v1/inbox")["items"]
    hit = next(i for i in inbox if i["kind"] == "lineup.preset_unusable")
    assert hit["data"].get("season_id") == sid
    lst = _get(m, "/v1/club/lineups")
    bad = next(i for i in lst["items"] if i["id"] == pid)
    assert not bad["valid"] and bad["problems"]
    # Can't assign an invalid preset; can go back to the main line-up.
    assert m.c.put(f"/v1/club/leagues/{lid}/lineup", json={"preset_id": pid},
                   headers=auth(m.tok, m.key())).status_code == 422
    back = m.c.put(f"/v1/club/leagues/{lid}/lineup", json={"preset_id": None}, headers=auth(m.tok, m.key()))
    assert back.status_code == 200 and back.json()["leagues"][0]["preset_id"] is None
    # Deleting a preset removes it from leagues too.
    pid2 = _save(m, "Main copy").json()["id"]
    m.c.put(f"/v1/club/leagues/{lid}/lineup", json={"preset_id": pid2}, headers=auth(m.tok, m.key()))
    m.c.delete(f"/v1/club/lineups/{pid2}", headers=auth(m.tok, m.key()))
    assert _get(m, "/v1/club/lineups")["leagues"][0]["preset_id"] is None


def test_invalid_main_lineup_is_reported_not_forfeited(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    from app.domains.squad.analysis import squad
    from app.domains.squad.presets import lineup_for_match
    m = mk()
    club = uuid.UUID(m.cid)
    with engine.begin() as c:
        c.execute(text("delete from lineup_members where club_id=:c and kind='XI' and ordinal=1"), {"c": club})
    with engine.begin() as c:
        xi, _ = lineup_for_match(c, club, None, squad(c, club))
        assert len(xi) == 10  # the engine's new_match then builds its own best legal XI
    assert any(i["kind"] == "lineup.auto" for i in _get(m, "/v1/inbox")["items"])
    a = _get(m, "/v1/club/squad/analysis")
    assert not a["lineup_valid"] and a["weaknesses"][0]["code"] == "lineup_invalid"


# --- keeper and bowling plan ----------------------------------------------------------------------------------

def _set_flag(engine: Engine, on: bool) -> None:
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=:e where name='bowling_plans'"), {"e": on})


def test_keeper_and_bowling_plan(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    from app.domains.clubs.tactics import plan_for_engine
    m = mk()
    lu = _lineup(m)
    ps = {x["id"]: x for x in _players(engine, m)}
    keeper = next(i for i in lu["xi"] if ps[i]["role"] == "Wicketkeeper")
    batter = next(i for i in lu["xi"] if ps[i]["role"] in rules.BATTERS)
    bench_keeper = next((i for i in ps if ps[i]["role"] == "Wicketkeeper" and i not in lu["xi"]), None)
    bowlers = [i for i in lu["xi"] if ps[i]["role"] in rules.BOWLING_ROLES]
    v = 0

    def put(**kw: Any) -> Any:
        return m.c.put("/v1/club/tactics", json={"expected_version": v, **kw}, headers=auth(m.tok, m.key()))
    assert put(keeper_id=batter).status_code == 422
    if bench_keeper:
        assert put(keeper_id=bench_keeper).status_code == 422
    r = put(keeper_id=keeper)
    assert r.status_code == 200 and r.json()["keeper_id"] == keeper
    v = r.json()["version"]
    r = put(bat_plan="attack")  # keeper_id omitted: kept
    assert r.status_code == 200 and r.json()["keeper_id"] == keeper
    v = r.json()["version"]

    assert put(bowl_phases={"powerplay": bowlers[:4]}).status_code == 422  # max 3
    assert put(bowl_phases={"powerplay": [bowlers[0], bowlers[0]]}).status_code == 422
    assert put(bowl_phases={"death": [batter]}).status_code == 422
    assert put(bowl_phases={"tea": [bowlers[0]]}).status_code == 422
    r = put(bowl_phases={"powerplay": bowlers[:2], "death": [bowlers[2]]})
    assert r.status_code == 200, r.text
    t = r.json()
    assert t["bowl_phases"] == {"powerplay": bowlers[:2], "middle": [], "death": [bowlers[2]]}
    assert t["bowling_plan_active"] is False and t["keeper_id"] == keeper
    with engine.connect() as c:
        assert "bowl_phases" not in plan_for_engine(c, uuid.UUID(m.cid))  # flag off: saved, not used
    _set_flag(engine, True)
    try:
        assert _get(m, "/v1/club/tactics")["bowling_plan_active"] is True
        with engine.connect() as c:
            out = plan_for_engine(c, uuid.UUID(m.cid))
            assert out["bowl_phases"] == {"powerplay": bowlers[:2], "death": [bowlers[2]]}
            assert out["bowl_plan_rule"] == "engine_top2"  # new matches store the rule with the plan
    finally:
        _set_flag(engine, False)
