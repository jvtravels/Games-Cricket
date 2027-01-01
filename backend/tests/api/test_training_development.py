"""Section 10 gaps: training suggestion, next-session upgrade hint and per-player skill history."""
import uuid
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.players.aging import age_due
from app.domains.players.development import RELEVANT
from app.domains.players.training import current_week
from tests.api.conftest import auth


def _club(client: TestClient, tok: str) -> str:
    body = {"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"}
    r = client.post("/v1/clubs", json=body, headers=auth(tok, "club-key-0001"))
    assert r.status_code == 201
    return str(r.json()["id"])


def _state(client: TestClient, tok: str, pid: str) -> Any:
    r = client.get(f"/v1/players/{pid}/training", headers=auth(tok))
    assert r.status_code == 200, r.text
    return r.json()


def _first(client: TestClient, tok: str) -> dict[str, Any]:
    return dict(client.get("/v1/club/roster", headers=auth(tok)).json()["players"][0])


def test_suggestion_is_a_relevant_skill_below_potential(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    _club(client, t)
    for p in client.get("/v1/club/roster", headers=auth(t)).json()["players"][:6]:
        st = _state(client, t, p["id"])
        rec = st["recommendation"]
        assert rec is not None
        skill = next(s for s in st["skills"] if s["skill"] == rec["skill"])
        assert not skill["at_potential"]
        assert rec["skill"] in RELEVANT[p["role"]] or rec["skill"] == "fielding"
        assert 1 <= len(rec["reasons"]) <= 2 and all(isinstance(x, str) and x for x in rec["reasons"])


def test_no_suggestion_when_trained_capped_or_all_at_potential(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    _club(client, t)
    pid = _first(client, t)["id"]
    with engine.begin() as c:
        week = current_week(c)
        c.execute(text("update players set growth=4, growth_cycle=:cy where id=:p"), {"cy": week // 4, "p": pid})
    st = _state(client, t, pid)
    assert st["recommendation"] is None and st["recommendation_note"]
    with engine.begin() as c:
        c.execute(text("update players set growth=0, batting=potential, bowling=potential, fielding=potential, "
                       "pace_handling=potential, spin_handling=potential, power=potential, accuracy=potential, "
                       "composure=potential where id=:p"), {"p": pid})
    st = _state(client, t, pid)
    assert st["recommendation"] is None and "potential" in st["recommendation_note"]


def test_next_session_upgrade_flag(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    _club(client, t)
    pid = _first(client, t)["id"]
    with engine.begin() as c:
        c.execute(text("update players set age=30, potential=99, batting=50, power=50 where id=:p"), {"p": pid})
        c.execute(text("insert into training_xp (player_id, skill, xp) values (:p,'batting',59)"), {"p": pid})
    st = _state(client, t, pid)
    by = {s["skill"]: s for s in st["skills"]}
    assert st["xp_per_session"] == 55
    assert by["batting"]["next_session_upgrade"] is True  # 59 + 55 >= 60
    assert by["power"]["next_session_upgrade"] is False   # 0 + 55 < 60
    with engine.begin() as c:  # an upgrade the growth cap would block is not promised
        c.execute(text("update players set growth=4, growth_cycle=:cy where id=:p"),
                  {"cy": current_week(c) // 4, "p": pid})
    assert all(not s["next_session_upgrade"] for s in _state(client, t, pid)["skills"])


def test_history_lists_training_and_ageing_newest_first(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    cid = _club(client, t)
    with engine.begin() as c:
        pid = c.execute(text("select id from players where club_id=:c and not nontradable order by id limit 1"),
                        {"c": cid}).scalar_one()
        c.execute(text("update players set age=33, role='Fast bowler', power=60, fielding=60, bowling=60, "
                       "potential=99, created_at=now()-interval '400 days', retire_age=60 where id=:p"),
                  {"p": pid})
    pid = str(pid)
    assert _state(client, t, pid)["history"] == []
    r = client.post(f"/v1/players/{pid}/train", json={"skill": "accuracy"}, headers=auth(t, "hist-key-0001"))
    assert r.status_code == 200, r.text
    age_due(engine)
    with engine.connect() as c:
        rows = c.execute(text("select skill, skill_before, skill_after, club_id from player_attribute_changes "
                              "where player_id=:p order by skill"), {"p": pid}).all()
    assert {x.skill for x in rows} >= {"power", "fielding", "bowling"}
    assert all(x.skill_after == x.skill_before - 1 and str(x.club_id) == cid for x in rows)
    hist = _state(client, t, pid)["history"]
    sources = [h["source"] for h in hist]
    assert sources.count("training") == 1 and sources.count("ageing") == len(rows)
    tr = next(h for h in hist if h["source"] == "training")
    assert tr["skill"] == "accuracy" and tr["xp_gained"] == 35 and tr["after"] >= tr["before"]
    assert all(h["xp_gained"] is None for h in hist if h["source"] == "ageing")
    ats = [h["at"] for h in hist]
    assert ats == sorted(ats, reverse=True)


def test_history_only_covers_time_at_my_club(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b = token(), token()
    _club(client, a)
    cid_b = _club(client, b)
    pid = _first(client, a)["id"]
    skill = next(s["skill"] for s in _state(client, a, pid)["skills"] if not s["at_potential"])
    assert client.post(f"/v1/players/{pid}/train", json={"skill": skill},
                       headers=auth(a, "priv-key-0001")).status_code == 200
    assert client.get(f"/v1/players/{pid}/training", headers=auth(b)).status_code == 404
    with engine.begin() as c:  # the player moves to club B: A's sessions are not B's history
        c.execute(text("update players set club_id=:c where id=:p"), {"c": cid_b, "p": pid})
    assert _state(client, b, pid)["history"] == []
