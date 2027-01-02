# ruff: noqa: F811, F401
"""Tactical playbooks API (policy playbook-v1, flag `playbooks`): CRUD, limits, scope checks, the one-default
rule, optimistic versions, the flag gate at kick-off and the own-side-only post-match history."""
import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.exc import IntegrityError

from app.domains.leagues.season_run import play_due
from app.domains.match.playbook import POLICY
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr, mk
from tests.api.test_season_play import _get, _started

PB = "/v1/club/playbooks"
RULES = [{"when": "powerplay", "do": "bat_attack"}, {"when": "scoring_fast", "at": 9, "do": "bowl_defend"},
         {"when": "weak_vs_spin", "do": "bowl_spin"}, {"when": "early_wickets", "at": 3, "do": "bat_safe"}]


@pytest.fixture
def pb_flag(engine: Engine):  # type: ignore[no-untyped-def]
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=true where name='playbooks'"))
    yield
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=false where name='playbooks'"))


def _post(m: Mgr, path: str, body: dict[str, Any] | None = None) -> Any:
    return m.c.post(path, json=body or {}, headers=auth(m.tok, m.key()))


def _new(m: Mgr, name: str = "Plan A", rules: list[dict[str, Any]] | None = None, **kw: Any) -> Any:
    return _post(m, PB, {"name": name, "rules": RULES if rules is None else rules, **kw})


def test_flag_is_off_by_default(engine: Engine) -> None:
    with engine.begin() as c:
        assert c.execute(text("select enabled from feature_flags where name='playbooks'")).scalar_one() is False


def test_create_list_edit_duplicate_default_delete(mk) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    empty = _get(m, PB)
    assert empty["playbooks"] == [] and empty["active"] is False and empty["policy"] == POLICY.version
    assert {t["when"] for t in empty["triggers"]} >= {"powerplay", "impact_bat", "death_reserve"}
    a = _new(m)
    assert a.status_code == 201, a.text
    a = a.json()
    assert a["is_default"] is True  # the first playbook for every match becomes the default
    assert a["rules"][0] == {"when": "powerplay", "at": None, "do": "bat_attack"}
    b = _new(m, "Plan B", RULES[:1]).json()
    assert b["is_default"] is False

    r = m.c.put(f"{PB}/{b['id']}", json={"name": "  Plan   Bee ", "rules": RULES[1:], "scope": "any",
                                          "expected_version": b["version"]}, headers=auth(m.tok, m.key()))
    assert r.status_code == 200, r.text
    assert r.json()["name"] == "Plan Bee" and len(r.json()["rules"]) == 3 and r.json()["version"] == b["version"] + 1
    stale = m.c.put(f"{PB}/{b['id']}", json={"name": "x", "rules": [], "scope": "any",
                                              "expected_version": b["version"]}, headers=auth(m.tok, m.key()))
    assert stale.status_code == 409 and "STALE_VERSION" in stale.text

    d = _post(m, f"{PB}/{a['id']}/duplicate")
    assert d.status_code == 201 and d.json()["name"] == "Plan A copy" and d.json()["is_default"] is False
    assert d.json()["rules"] == a["rules"]

    lst = _post(m, f"{PB}/{b['id']}/default").json()
    assert [p["name"] for p in lst["playbooks"] if p["is_default"]] == ["Plan Bee"]

    lst = m.c.delete(f"{PB}/{b['id']}", headers=auth(m.tok, m.key())).json()
    defaults = [p["name"] for p in lst["playbooks"] if p["is_default"]]
    assert defaults == ["Plan A"]  # the default moves to the oldest remaining playbook
    assert len(lst["playbooks"]) == 2


def test_validation_messages(mk) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    cases = [
        ({"name": "", "rules": []}, "characters"),
        ({"name": "x" * 41, "rules": []}, "characters"),
        ({"name": "ok", "rules": [{"when": "powerplay", "do": "bowl_spin"}]}, "fit the situation"),
        ({"name": "ok", "rules": [{"when": "early_wickets", "at": 9, "do": "bat_safe"}]}, "thresholds"),
        ({"name": "ok", "rules": [{"when": "nope", "do": "bat_attack"}]}, "Unknown"),
        ({"name": "ok", "rules": [RULES[0]] * (POLICY.max_rules + 1)}, "up to"),
        ({"name": "ok", "rules": [], "scope": "opponent"}, "Pick the league or club"),
        ({"name": "ok", "rules": [], "scope": "any", "scope_id": str(uuid.uuid4())}, "no league or club"),
        ({"name": "ok", "rules": [], "scope": "league", "scope_id": str(uuid.uuid4())}, "joined"),
        ({"name": "ok", "rules": [], "scope": "opponent", "scope_id": m.cid}, "another club"),
    ]
    for body, msg in cases:
        r = _post(m, PB, body)
        assert r.status_code == 422 and msg in r.text, (body, r.text)


def test_playbook_limit(mk) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    for n in range(POLICY.max_playbooks):
        assert _new(m, f"P{n}", []).status_code == 201
    r = _new(m, "one too many", [])
    assert r.status_code == 422 and f"up to {POLICY.max_playbooks}" in r.text


def test_scopes_and_one_per_scope(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    me, rival = ms[0], ms[1]
    with engine.begin() as c:
        league = str(c.execute(text("select league_id from seasons where id=:s"), {"s": sid}).scalar_one())
    lg = _new(me, "League plan", scope="league", scope_id=league)
    assert lg.status_code == 201, lg.text
    assert lg.json()["scope_name"] and lg.json()["is_default"] is False
    again = _new(me, "Another", scope="league", scope_id=league)
    assert again.status_code == 409
    op = _new(me, "Rival plan", scope="opponent", scope_id=rival.cid)
    assert op.status_code == 201 and op.json()["scope_name"]
    r = _post(me, f"{PB}/{op.json()['id']}/default")
    assert r.status_code == 422 and "every match" in r.text
    # another club's playbook is invisible and untouchable
    assert _post(rival, f"{PB}/{op.json()['id']}/duplicate").status_code == 404
    assert rival.c.delete(f"{PB}/{op.json()['id']}", headers=auth(rival.tok, rival.key())).status_code == 404
    assert _get(rival, PB)["playbooks"] == []


def test_db_keeps_one_default_per_club(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    _new(m, "A", [])
    with pytest.raises(IntegrityError), engine.begin() as c:
        c.execute(text("insert into club_playbooks (club_id, name, is_default, policy_version) "
                       "values (:c, 'B', true, 'playbook-v1')"), {"c": m.cid})
    with pytest.raises(IntegrityError), engine.begin() as c:
        c.execute(text("insert into club_playbooks (club_id, name, scope, scope_id, is_default, policy_version) "
                       "values (:c, 'C', 'opponent', :c, false, 'playbook-v1')"), {"c": m.cid})


def test_create_is_idempotent(mk) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    body = {"name": "Once", "rules": RULES}
    h = auth(m.tok, "pb-key-000000001")
    one = m.c.post(PB, json=body, headers=h)
    two = m.c.post(PB, json=body, headers=h)
    assert one.status_code == two.status_code == 201
    assert two.headers["Idempotent-Replayed"] == "true" and one.json()["id"] == two.json()["id"]
    assert len(_get(m, PB)["playbooks"]) == 1
    clash = m.c.post(PB, json={**body, "name": "Different"}, headers=h)
    assert clash.status_code in (409, 422)


def _fixture(engine: Engine, sid: str) -> Any:
    with engine.begin() as c:
        f = c.execute(text("select id, home_club_id h, away_club_id a from fixtures where season_id=:s and "
                           "stage='league' order by scheduled_at, id limit 1"), {"s": sid}).one()
        c.execute(text("update fixtures set scheduled_at = now() - interval '1 second' where id=:f"), {"f": f.id})
    return f


def _play(client: TestClient, mk, engine: Engine) -> tuple[str, Mgr, Mgr, Mgr]:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    for m in ms:
        assert _new(m, "House style").status_code == 201
    f = _fixture(engine, sid)
    play_due(engine)
    by = {str(m.cid): m for m in ms}
    outsider = next(m for m in ms if str(m.cid) not in (str(f.h), str(f.a)))
    return str(f.id), by[str(f.h)], by[str(f.a)], outsider


def test_kickoff_takes_opponent_then_league_then_default(client: TestClient, mk, engine: Engine,  # type: ignore[no-untyped-def]
                                                         pb_flag) -> None:
    sid, ms = _started(client, mk, engine, 4)
    f = _fixture(engine, sid)
    by = {str(m.cid): m for m in ms}
    home, away = by[str(f.h)], by[str(f.a)]
    other = next(m for m in ms if str(m.cid) not in (str(f.h), str(f.a)))
    with engine.begin() as c:
        league = str(c.execute(text("select league_id from seasons where id=:s"), {"s": sid}).scalar_one())
    # home has all three: the one for this opponent wins
    assert _new(home, "Home default").status_code == 201
    assert _new(home, "Home league", scope="league", scope_id=league).status_code == 201
    assert _new(home, "Home vs away", scope="opponent", scope_id=str(away.cid)).status_code == 201
    # away has a default, a league one and one for a club it is not playing: the league one wins
    assert _new(away, "Away default").status_code == 201
    assert _new(away, "Away league", scope="league", scope_id=league).status_code == 201
    assert _new(away, "Away vs other", scope="opponent", scope_id=str(other.cid)).status_code == 201
    play_due(engine)
    fid = str(f.id)
    assert _get(home, f"/v1/fixtures/{fid}/playbook")["playbook"] == "Home vs away"
    assert _get(away, f"/v1/fixtures/{fid}/playbook")["playbook"] == "Away league"


def test_default_is_used_when_nothing_more_specific(client: TestClient, mk, engine: Engine,  # type: ignore[no-untyped-def]
                                                    pb_flag) -> None:
    sid, ms = _started(client, mk, engine, 4)
    f = _fixture(engine, sid)
    home = next(m for m in ms if str(m.cid) == str(f.h))
    assert _new(home, "Only default").status_code == 201
    play_due(engine)
    assert _get(home, f"/v1/fixtures/{f.id}/playbook")["playbook"] == "Only default"


def test_flag_off_matches_ignore_playbooks(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    fid, home, _, _ = _play(client, mk, engine)
    with engine.begin() as c:
        n = c.execute(text("select count(*) from match_playbook_actions where fixture_id=:f"), {"f": fid}).scalar()
    assert n == 0
    h = _get(home, f"/v1/fixtures/{fid}/playbook")
    assert h["actions"] == [] and h["playbook"] is None


def test_history_records_own_side_only(client: TestClient, mk, engine: Engine, pb_flag) -> None:  # type: ignore[no-untyped-def]
    fid, home, away, outsider = _play(client, mk, engine)
    with engine.begin() as c:
        status = c.execute(text("select status from fixtures where id=:f"), {"f": fid}).scalar_one()
        rows = c.execute(text("select club_id::text c, count(*) n from match_playbook_actions where fixture_id=:f "
                              "group by club_id"), {"f": fid}).all()
    assert status == "completed"
    assert {r.c for r in rows} == {str(home.cid), str(away.cid)}
    h = _get(home, f"/v1/fixtures/{fid}/playbook")
    a = _get(away, f"/v1/fixtures/{fid}/playbook")
    assert h["playbook"] == "House style" and h["actions"]
    assert len(h["actions"]) == {r.c: r.n for r in rows}[str(home.cid)]
    assert len(a["actions"]) == {r.c: r.n for r in rows}[str(away.cid)]
    for x in h["actions"]:
        assert x["over"] >= 1 and x["rule"] >= 1 and x["innings"] in (1, 2)
        assert "side" not in x and "club_id" not in x
    r = outsider.c.get(f"/v1/fixtures/{fid}/playbook", headers=auth(outsider.tok))
    assert r.status_code == 404


def test_rule_change_after_kickoff_does_not_touch_the_stored_match(client: TestClient, mk, engine: Engine,  # type: ignore[no-untyped-def]
                                                                   pb_flag) -> None:
    fid, home, _, _ = _play(client, mk, engine)
    before = _get(home, f"/v1/fixtures/{fid}/playbook")
    pb = _get(home, PB)["playbooks"][0]
    r = home.c.put(f"{PB}/{pb['id']}", json={"name": "Changed", "rules": [], "scope": "any",
                                               "expected_version": pb["version"]}, headers=auth(home.tok, home.key()))
    assert r.status_code == 200
    assert _get(home, f"/v1/fixtures/{fid}/playbook") == before


def test_live_view_shows_own_playbook_only(client: TestClient, mk, engine: Engine, pb_flag) -> None:  # type: ignore[no-untyped-def]
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=true where name='live_matches'"))
    try:
        sid, ms = _started(client, mk, engine, 4)
        f = _fixture(engine, sid)
        by = {str(m.cid): m for m in ms}
        home, away = by[str(f.h)], by[str(f.a)]
        assert _new(home, "Home plan").status_code == 201
        play_due(engine)
        fid = str(f.id)
        hv = _get(home, f"/v1/fixtures/{fid}/live")
        av = _get(away, f"/v1/fixtures/{fid}/live")
        assert hv["status"] == "live"
        assert hv["my_playbook"]["name"] == "Home plan"
        assert av.get("my_playbook") is None  # the away club has none, and never sees the home club's
        assert "Home plan" not in str(av)
        with engine.begin() as c:
            origin = c.execute(text("select origin from match_attempts where fixture_id=:f"),
                               {"f": fid}).scalar_one()
        assert origin["plans"][0]["playbook"]["name"] == "Home plan"  # frozen into the immutable origin
    finally:
        with engine.begin() as c:
            c.execute(text("update feature_flags set enabled=false where name='live_matches'"))


def test_export_includes_playbooks_and_purge_drops_them(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    from app.domains.accounts.privacy import purge_due
    m = mk()
    assert _new(m, "My secret plan").status_code == 201
    ex = m.c.get("/v1/me/export", headers=auth(m.tok)).json()
    assert [p["name"] for p in ex["playbooks"]] == ["My secret plan"]
    assert m.c.post("/v1/me/delete", json={"confirm": True}, headers=auth(m.tok, m.key())).status_code == 200
    with engine.begin() as c:
        c.execute(text("update accounts set deletion_purge_at=now() - interval '1 minute' where status='deleting' "
                       "and id=(select account_id from clubs where id=:c)"), {"c": m.cid})
    assert purge_due(engine) >= 1
    with engine.begin() as c:
        assert c.execute(text("select count(*) from club_playbooks where club_id=:c"), {"c": m.cid}).scalar() == 0
