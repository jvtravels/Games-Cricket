import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.scouting.service import POLICY
from tests.api.conftest import auth


@pytest.fixture
def flag(engine: Engine):  # type: ignore[no-untyped-def]
    def set_(on: bool) -> None:
        with engine.begin() as c:
            c.execute(text("update feature_flags set enabled=:o where name='scouting'"), {"o": on})
    yield set_
    set_(False)


class S:
    def __init__(self, client: TestClient, tok: str, cid: str) -> None:
        self.c, self.tok, self.cid = client, tok, cid

    def offer(self) -> Any:
        return self.c.get("/v1/scout", headers=auth(self.tok))

    def accept(self, oid: str, key: str | None = None) -> Any:
        return self.c.post(f"/v1/scout/{oid}/accept", json={}, headers=auth(self.tok, key or uuid.uuid4().hex))

    def decline(self, oid: str) -> Any:
        return self.c.post(f"/v1/scout/{oid}/decline", json={}, headers=auth(self.tok, uuid.uuid4().hex))

    def purse(self) -> int:
        return int(self.c.get("/v1/wallet", headers=auth(self.tok)).json()["purse_available"])

    def roster(self) -> int:
        return len(self.c.get("/v1/club/roster", headers=auth(self.tok)).json()["players"])


@pytest.fixture
def s(client: TestClient, token):  # type: ignore[no-untyped-def]
    t = token()
    r = client.post("/v1/clubs", json={"name": f"Scout {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(t, "club-key-0001"))
    assert r.status_code == 201
    return S(client, t, r.json()["id"])


def _free_slot(engine: Engine, cid: str) -> None:
    with engine.begin() as c:  # a fresh club is at 16 of 22; fill it to the cap for the full-roster test
        n = c.execute(text("select count(*) from players where club_id=:c and status='owned'"), {"c": cid}).scalar_one()
        for i in range(22 - n):
            c.execute(text(
                "insert into players (status,club_id,name,role,batting,bowling,fielding,pace_handling,spin_handling,"
                "power,accuracy,composure,form,rating,potential,age,retire_age) values ('owned',:c,:n,'Anchor',"
                "50,50,50,50,50,50,50,50,0,50,60,25,38)"), {"c": cid, "n": f"Filler {i}"})


def test_off_by_default(s: S) -> None:
    assert s.offer().status_code == 404


def test_offer_shows_range_never_the_ceiling(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    r = s.offer()
    assert r.status_code == 200
    o = r.json()["offer"]
    assert o["status"] == "offered" and o["price_lakh"] == POLICY.price_lakh
    assert o["potential_low"] <= o["potential_high"] and o["potential_low"] >= o["rating"]
    assert 17 <= o["age"] <= 20
    assert "prospect" not in o and "true_potential" not in o and "potential" not in o
    assert o["potential_high"] - o["potential_low"] == POLICY.range_width
    with engine.begin() as c:  # the private ceiling sits inside the disclosed range
        row = c.execute(text("select prospect, potential_low lo, potential_high hi from scout_offers where id=:i"),
                        {"i": o["id"]}).one()
    assert row.lo <= row.prospect["potential"] <= row.hi
    assert s.offer().json()["offer"]["id"] == o["id"]  # same offer all cycle, no reroll by refreshing


def test_accept_pays_purse_and_adds_player(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    o = s.offer().json()["offer"]
    before_p, before_n = s.purse(), s.roster()
    r = s.accept(o["id"])
    assert r.status_code == 200, r.text
    assert s.purse() == before_p - POLICY.price_lakh and s.roster() == before_n + 1
    with engine.begin() as c:
        p = c.execute(text("select status, potential, age from players where id=:i"),
                      {"i": r.json()["player_id"]}).one()
        assert p.status == "owned" and 17 <= p.age <= 20
        assert c.execute(text("select coalesce(sum(balance),0) from ledger_accounts where currency='purse'")
                         ).scalar_one() == 0
    again = s.accept(o["id"])  # fresh key: already taken
    assert again.status_code == 409 and s.roster() == before_n + 1
    assert s.offer().json()["offer"]["status"] == "accepted"


def test_same_key_replays_once(s: S, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    o = s.offer().json()["offer"]
    before, k = s.purse(), uuid.uuid4().hex
    a, b = s.accept(o["id"], k), s.accept(o["id"], k)
    assert a.status_code == b.status_code == 200 and b.headers["Idempotent-Replayed"] == "true"
    assert s.purse() == before - POLICY.price_lakh


def test_decline_costs_nothing_and_no_second_offer_this_cycle(s: S, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    o = s.offer().json()["offer"]
    before, n = s.purse(), s.roster()
    assert s.decline(o["id"]).status_code == 200
    assert s.purse() == before and s.roster() == n
    assert s.accept(o["id"]).status_code == 409
    again = s.offer().json()
    assert again["offer"]["id"] == o["id"] and again["offer"]["status"] == "declined"  # no reroll


def test_expired_offer_cannot_be_accepted(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    o = s.offer().json()["offer"]
    with engine.begin() as c:
        c.execute(text("update scout_offers set expires_at = now() - interval '1 second' where id=:i"), {"i": o["id"]})
    r = s.accept(o["id"])
    assert r.status_code == 409 and r.json()["code"] == "SCOUT_EXPIRED"
    assert s.offer().json()["offer"]["status"] == "expired"


def test_full_roster_blocks_accept_without_charge(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    o = s.offer().json()["offer"]
    _free_slot(engine, s.cid)
    before = s.purse()
    r = s.accept(o["id"])
    assert r.status_code == 409 and r.json()["code"] == "NO_SLOT"
    assert s.purse() == before


def test_cannot_afford_is_rejected_without_a_player(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    o = s.offer().json()["offer"]
    with engine.begin() as c:
        c.execute(text("update scout_offers set price_lakh=999999 where id=:i"), {"i": o["id"]})
    n = s.roster()
    r = s.accept(o["id"])
    assert r.status_code == 409 and r.json()["code"] == "INSUFFICIENT_FUNDS" and s.roster() == n


def test_next_cycle_gives_a_new_offer(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    first = s.offer().json()["offer"]["id"]
    with engine.begin() as c:
        c.execute(text("update clubs set created_at = created_at - make_interval(days => :d) where id=:c"),
                  {"d": POLICY.cycle_days, "c": s.cid})
    assert s.offer().json()["offer"]["id"] != first


def test_concurrent_accepts_sign_once(s: S, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    o = s.offer().json()["offer"]
    n = s.roster()
    with ThreadPoolExecutor(6) as ex:
        codes = list(ex.map(lambda _: s.accept(o["id"]).status_code, range(6)))
    assert codes.count(200) == 1 and codes.count(409) == 5 and s.roster() == n + 1


def test_other_club_cannot_touch_my_offer(s: S, flag, client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    o = s.offer().json()["offer"]
    t = token()
    client.post("/v1/clubs", json={"name": f"Rival {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                headers=auth(t, "club-key-0001"))
    other = S(client, t, "")
    assert other.accept(o["id"]).status_code == 404 and other.decline(o["id"]).status_code == 404
