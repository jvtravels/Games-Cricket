"""Moderation at the API, club-create rate limit, and worker staleness health."""
from sqlalchemy import Engine, text

from tests.api.conftest import auth


def test_bad_club_name_rejected(client, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    r = client.post("/v1/clubs", json={"name": "IPL Heroes", "city": "Pune"},
                    headers=auth(t, "mod-key-0001"))
    assert r.status_code == 422 and r.json()["details"]["field"] == "name"
    r = client.post("/v1/clubs", json={"name": "Pune Heroes", "city": "Admin City"},
                    headers=auth(t, "mod-key-0002"))
    assert r.status_code == 422 and r.json()["details"]["field"] == "city"


def test_club_create_rate_limit(client, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    codes = [client.post("/v1/clubs", json={"name": "Shit Club", "city": "Pune"},
                         headers=auth(t, f"rl-key-{i:04d}")).status_code for i in range(22)]
    assert codes[:20] == [422] * 20 and codes[20:] == [429, 429]


def test_worker_health(client, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    with engine.begin() as c:
        c.execute(text("delete from worker_heartbeats"))
    assert client.get("/health/worker").status_code == 503
    with engine.begin() as c:
        c.execute(text("insert into worker_heartbeats (worker_id) values ('t1')"))
    r = client.get("/health/worker")
    assert r.status_code == 200 and r.json()["status"] == "ok"
    with engine.begin() as c:
        c.execute(text("update worker_heartbeats set beat_at = now() - interval '5 minutes'"))
    assert client.get("/health/worker").status_code == 503
    with engine.begin() as c:
        c.execute(text("delete from worker_heartbeats"))
