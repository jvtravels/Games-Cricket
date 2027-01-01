"""Tutorial checklist and manager profile (reputation, achievements). Everything is derived on read from
server records; the client can never mark a step or an achievement done."""
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.api.conftest import auth


def _mk(client: TestClient, t: str) -> str:
    r = client.post("/v1/clubs", json={"name": f"Prog {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(t, "club-key-0001"))
    assert r.status_code == 201, r.text
    return str(client.get("/v1/me", headers=auth(t)).json()["club"]["id"])


def _steps(client: TestClient, t: str) -> dict[str, str]:
    r = client.get("/v1/club/tutorial", headers=auth(t))
    assert r.status_code == 200, r.text
    return {s["key"]: s["state"] for s in r.json()["steps"]}


def test_new_club_has_nothing_done(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token(); _mk(client, t)
    j = client.get("/v1/club/tutorial", headers=auth(t)).json()
    assert j["done"] == 0 and j["total"] == len(j["steps"]) >= 6
    assert set(_steps(client, t).values()) == {"todo"}
    assert all(s["title"] and s["hint"] and s["tab"] for s in j["steps"])


def test_steps_tick_from_real_actions(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token(); _mk(client, t)
    assert client.put("/v1/club/tactics", json={"expected_version": 0, "bat_plan": "attack", "bowl_plan": "safe"},
                      headers=auth(t, uuid.uuid4().hex)).status_code == 200
    pid = client.get("/v1/club/roster", headers=auth(t)).json()["players"][0]["id"]
    st = client.get(f"/v1/players/{pid}/training", headers=auth(t)).json()
    skill = next(s["skill"] for s in st["skills"] if not s["at_potential"])
    assert client.post(f"/v1/players/{pid}/train", json={"skill": skill},
                       headers=auth(t, uuid.uuid4().hex)).status_code == 200
    s = _steps(client, t)
    assert s["tactics"] == "done" and s["train"] == "done" and s["bid"] == "todo"
    assert client.get("/v1/club/tutorial", headers=auth(t)).json()["done"] == 2


def test_a_rejected_write_does_not_tick(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token(); _mk(client, t)
    r = client.put("/v1/club/identity", json={"crest": "nope"}, headers=auth(t, uuid.uuid4().hex))
    assert r.status_code == 422
    assert _steps(client, t)["identity"] == "todo"


def test_guest_sees_locked_steps(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token(is_anonymous=True); _mk(client, t)
    s = _steps(client, t)
    assert s["bid"] == "locked" and s["league"] == "locked" and s["tactics"] == "todo"


def test_tutorial_is_read_only(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token(); _mk(client, t)
    for m in ("post", "put"):
        assert getattr(client, m)("/v1/club/tutorial", json={"key": "bid"}, headers=auth(t, "k-" + m)).status_code == 405


def test_profile_starts_at_zero(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token(); _mk(client, t)
    r = client.get("/v1/club/profile", headers=auth(t))
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["reputation"]["score"] == 0 and j["reputation"]["tier"] == "Newcomer"
    assert j["reputation"]["next_tier_at"] > 0
    assert j["achievements"] and not any(a["earned"] for a in j["achievements"])
    assert all(a["earned_at"] is None for a in j["achievements"])
    body = r.text.lower()
    for secret in ("email", "balance", "lakh", "coins", "seed"):
        assert secret not in body


def test_achievement_comes_from_a_real_record(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token(); cid = _mk(client, t)
    pid = client.get("/v1/club/roster", headers=auth(t)).json()["players"][0]["id"]
    with engine.begin() as c:  # an auction signing as settlement would record it
        c.execute(text("insert into player_history (player_id,club_id,to_status,reason) "
                       "values (:p,:c,'owned','auction')"), {"p": pid, "c": cid})
    a = {x["key"]: x for x in client.get("/v1/club/profile", headers=auth(t)).json()["achievements"]}
    assert a["first_signing"]["earned"] and a["first_signing"]["earned_at"]
    assert not a["first_win"]["earned"]


def test_other_clubs_cannot_be_read_through_my_profile(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b = token(), token()
    _mk(client, a); cb = _mk(client, b)
    pid = client.get("/v1/club/roster", headers=auth(b)).json()["players"][0]["id"]
    with engine.begin() as c:
        c.execute(text("insert into player_history (player_id,club_id,to_status,reason) "
                       "values (:p,:c,'owned','auction')"), {"p": pid, "c": cb})
    mine = {x["key"]: x for x in client.get("/v1/club/profile", headers=auth(a)).json()["achievements"]}
    assert not mine["first_signing"]["earned"]
