import uuid
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.players.starter import ATTRS, generate, roster_for_engine
from app.engine.v3 import engine as v3
from tests.api.conftest import auth


def _club(client: TestClient, tok: str, key: str = "key-12345678") -> dict:  # type: ignore[type-arg]
    body = {"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"}
    r = client.post("/v1/clubs", json=body, headers=auth(tok, key))
    assert r.status_code == 201
    return r.json()  # type: ignore[no-any-return]


def test_starter_roster_is_18_balanced_and_legal(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    club = _club(client, t)
    r = client.get("/v1/club/roster", headers=auth(t)).json()
    assert len(r["players"]) == 18
    assert Counter(p["role"] for p in r["players"]) == Counter(v3.ROLES)
    lu = client.get("/v1/club/lineup", headers=auth(t)).json()
    assert len(lu["xi"]) == 11 and len(lu["bench"]) == 5
    assert not set(lu["xi"]) & set(lu["bench"])
    with engine.begin() as c:
        eng_players = roster_for_engine(c, uuid.UUID(club["id"]))
    assert v3.valid_xi(eng_players, lu["xi"], lu["bench"])  # frozen engine agrees it is legal
    assert all(p["tradable"] is False for p in r["players"])  # 28-day starter lock


def test_roster_matches_frozen_engine_for_the_private_seed(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    club = _club(client, t)
    cid = uuid.UUID(club["id"])
    with engine.begin() as c:
        seed = c.execute(text("select starter_seed from club_secrets where club_id=:c"),
                         {"c": cid}).scalar_one()
        rows = c.execute(text("select * from players where club_id=:c"), {"c": cid}).mappings().all()
    expect = sorted((p["role"], p["rating"], p["potential"], p["age"], *(p[a] for a in ATTRS))
                    for p in generate(cid, seed))
    got = sorted((r["role"], r["rating"], r["potential"], r["age"], *(r[a] for a in ATTRS))
                 for r in rows)
    assert got == expect


def test_no_private_fields_leak(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    _club(client, t)
    text_ = client.get("/v1/club/roster", headers=auth(t)).text
    for secret in ("retire_age", "starter_seed", "starter_lock_until", "club_id"):
        assert secret not in text_


def test_rosters_are_private_and_retry_does_not_reroll(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    a, b = token(), token()
    _club(client, a)
    first = client.get("/v1/club/roster", headers=auth(a)).json()
    client.post("/v1/clubs", json={"name": "Another One", "city": "Goa"},
                headers=auth(a, "key-retry-9999"))  # a retry must not regenerate players
    assert client.get("/v1/club/roster", headers=auth(a)).json() == first
    assert client.get("/v1/club/roster", headers=auth(b)).status_code == 404


def test_concurrent_creation_makes_exactly_one_roster(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    body = {"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"}

    def go(i: int) -> int:
        return client.post("/v1/clubs", json=body, headers=auth(t, f"key-par-{i:04d}")).status_code

    with ThreadPoolExecutor(8) as ex:
        assert set(ex.map(go, range(8))) == {201}
    assert len(client.get("/v1/club/roster", headers=auth(t)).json()["players"]) == 18
    with engine.begin() as c:
        assert c.execute(text("select count(*) from lineup_members lm join clubs cl on "
                              "cl.id=lm.club_id where cl.name=:n"), {"n": body["name"]}).scalar_one() == 16


def _put(client: TestClient, t: str, key: str, ver: int, xi: list, bench: list):  # type: ignore[no-untyped-def,type-arg]
    return client.put("/v1/club/lineup", headers=auth(t, key),
                      json={"expected_roster_version": ver, "xi": xi, "bench": bench})


def test_lineup_put_swaps_bumps_version_and_is_idempotent(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    _club(client, t)
    lu = client.get("/v1/club/lineup", headers=auth(t)).json()
    xi, bench = lu["xi"][::-1], lu["bench"][::-1]  # pure reorder is always legal
    r = _put(client, t, "lineup-key-01", lu["roster_version"], xi, bench)
    assert r.status_code == 200, r.text
    assert r.json()["roster_version"] == lu["roster_version"] + 1
    assert client.get("/v1/club/lineup", headers=auth(t)).json()["xi"] == xi
    again = _put(client, t, "lineup-key-01", lu["roster_version"], xi, bench)
    assert again.status_code == 200 and again.headers["Idempotent-Replayed"] == "true"


def test_lineup_put_rejects_stale_illegal_and_foreign(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    a, b = token(), token()
    _club(client, a)
    _club(client, b)
    la = client.get("/v1/club/lineup", headers=auth(a)).json()
    lb = client.get("/v1/club/lineup", headers=auth(b)).json()
    stale = _put(client, a, "stale-key-01", la["roster_version"] + 5, la["xi"], la["bench"])
    assert stale.status_code == 409 and stale.json()["code"] == "STALE_VERSION"
    dup = _put(client, a, "dup-key-0001", la["roster_version"], la["xi"], la["xi"][:5])
    assert dup.status_code == 422
    foreign = _put(client, a, "foreign-key-1", la["roster_version"], lb["xi"], lb["bench"])
    assert foreign.status_code == 422
    short = _put(client, a, "short-key-001", la["roster_version"], la["xi"][:10], la["bench"])
    assert short.status_code == 422
    assert client.get("/v1/club/lineup", headers=auth(a)).json() == la  # nothing changed
