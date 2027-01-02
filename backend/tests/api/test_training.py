import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.players.training import current_week
from tests.api.conftest import auth


def _setup(client: TestClient, tok: str) -> tuple[str, str]:
    body = {"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"}
    assert client.post("/v1/clubs", json=body, headers=auth(tok, "club-key-0001")).status_code == 201
    pid = client.get("/v1/club/roster", headers=auth(tok)).json()["players"][0]["id"]
    st = client.get(f"/v1/players/{pid}/training", headers=auth(tok)).json()
    skill = next(s["skill"] for s in st["skills"] if not s["at_potential"])
    return pid, skill


def _train(client: TestClient, tok: str, pid: str, skill: str, key: str) -> Any:
    return client.post(f"/v1/players/{pid}/train", json={"skill": skill}, headers=auth(tok, key))


def test_train_once_per_week_and_idempotent(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    pid, skill = _setup(client, t)
    r = _train(client, t, pid, skill, "train-key-001")
    assert r.status_code == 200, r.text
    assert r.json()["xp_gained"] > 0 and r.json()["skill_after"] >= r.json()["skill_before"]
    again = _train(client, t, pid, skill, "train-key-001")  # same key: replay, no second session
    assert again.status_code == 200 and again.headers["Idempotent-Replayed"] == "true"
    other = _train(client, t, pid, skill, "train-key-002")  # new key, same week
    assert other.status_code == 409 and other.json()["code"] == "ALREADY_TRAINED"
    st = client.get(f"/v1/players/{pid}/training", headers=auth(t)).json()
    assert st["trained_this_week"] is True
    with engine.begin() as c:
        assert c.execute(text("select count(*) from training_events where player_id=:p"),
                         {"p": pid}).scalar_one() == 1


def test_cannot_train_someone_elses_player(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    a, b = token(), token()
    pid, skill = _setup(client, a)
    _setup(client, b)
    assert _train(client, b, pid, skill, "foreign-key-1").status_code == 404
    assert client.get(f"/v1/players/{pid}/training", headers=auth(b)).status_code == 404


def test_unknown_skill_and_at_potential_do_not_use_the_week(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    pid, skill = _setup(client, t)
    assert _train(client, t, pid, "luck", "bad-skill-001").status_code == 422
    with engine.begin() as c:
        c.execute(text(f"update players set {skill}=potential where id=:p"), {"p": pid})
    r = _train(client, t, pid, skill, "potential-key-1")
    assert r.status_code == 409 and r.json()["code"] == "NO_UPGRADE_POSSIBLE"
    assert client.get(f"/v1/players/{pid}/training", headers=auth(t)).json()["trained_this_week"] is False


def test_growth_cap_and_week_rollover_and_upgrade(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    pid, skill = _setup(client, t)
    assert _train(client, t, pid, skill, "roll-key-0001").status_code == 200
    with engine.begin() as c:  # pretend the session happened last week; push XP to one short of a level
        week = current_week(c)
        c.execute(text("update training_events set week=:w where player_id=:p"), {"w": week - 1, "p": pid})
        c.execute(text("update players set last_training_week=:w, growth_cycle=:cy, growth=0, "
                       f"potential=99, age=30, {skill}=50 where id=:p"),
                  {"w": week - 1, "cy": week // 4, "p": pid})
        c.execute(text("update training_xp set xp=59 where player_id=:p and skill=:s"),
                  {"p": pid, "s": skill})
    up = _train(client, t, pid, skill, "roll-key-0002")
    assert up.status_code == 200 and up.json()["upgraded"] is True and up.json()["skill_after"] == 51
    with engine.begin() as c:  # growth cap reached in this cycle
        week = current_week(c)
        c.execute(text("delete from training_events where player_id=:p"), {"p": pid})
        c.execute(text("update players set last_training_week=:w, growth=4, growth_cycle=:cy where id=:p"),
                  {"w": week - 1, "cy": week // 4, "p": pid})
    capped = _train(client, t, pid, skill, "roll-key-0003")
    assert capped.status_code == 409 and capped.json()["code"] == "NO_UPGRADE_POSSIBLE"


def test_concurrent_trains_make_one_session(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    pid, skill = _setup(client, t)

    def go(i: int) -> int:
        return _train(client, t, pid, skill, f"par-train-{i:04d}").status_code

    with ThreadPoolExecutor(8) as ex:
        codes = list(ex.map(go, range(8)))
    assert codes.count(200) == 1 and codes.count(409) == 7
    with engine.begin() as c:
        assert c.execute(text("select count(*) from training_events where player_id=:p"),
                         {"p": pid}).scalar_one() == 1


def test_training_state_hides_private_fields(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    pid, _ = _setup(client, t)
    body = client.get(f"/v1/players/{pid}/training", headers=auth(t)).text
    for secret in ("retire_age", "starter_seed", '"potential"'):
        assert secret not in body
