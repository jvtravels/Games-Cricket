import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.api.conftest import auth


class Mgr:
    def __init__(self, client: TestClient, tok: str, cid: str) -> None:
        self.c, self.tok, self.cid, self.n = client, tok, cid, 0

    def key(self) -> str:
        self.n += 1
        return f"k-{self.cid[:8]}-{self.n:05d}"

    def bid(self, aid: str, m: int, key: str | None = None) -> Any:
        return self.c.post(f"/v1/market/auctions/{aid}/bids", json={"max_lakh": m},
                           headers=auth(self.tok, key or self.key()))

    def wallet(self) -> dict[str, Any]:
        return self.c.get("/v1/wallet", headers=auth(self.tok)).json()  # type: ignore[no-any-return]

    def auction(self, aid: str) -> dict[str, Any]:
        return self.c.get(f"/v1/market/auctions/{aid}", headers=auth(self.tok)).json()  # type: ignore[no-any-return]


@pytest.fixture
def mk(client: TestClient, token) -> Any:  # type: ignore[no-untyped-def]
    def make() -> Mgr:
        t = token()
        r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        assert r.status_code == 201
        return Mgr(client, t, r.json()["id"])
    return make


def _list(client: TestClient, engine: Engine, m: Mgr, reserve: int = 100, hours: int = 2) -> str:
    with engine.begin() as c:
        c.execute(text("update players set starter_lock_until=null where club_id=:c"), {"c": m.cid})
    pid = client.get("/v1/club/roster", headers=auth(m.tok)).json()["players"][-1]["id"]
    r = client.post("/v1/market/auctions", headers=auth(m.tok, m.key()),
                    json={"player_id": pid, "reserve_lakh": reserve, "duration_hours": hours})
    assert r.status_code == 201, r.text
    return r.json()["id"]  # type: ignore[no-any-return]


def test_listing_rules(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s = mk()
    pid = client.get("/v1/club/roster", headers=auth(s.tok)).json()["players"][0]["id"]
    body = {"player_id": pid, "reserve_lakh": 100, "duration_hours": 2}
    locked = client.post("/v1/market/auctions", json=body, headers=auth(s.tok, s.key()))
    assert locked.status_code == 409 and locked.json()["code"] == "STARTER_LOCK"
    aid = _list(client, engine, s)
    assert client.get(f"/v1/market/auctions/{aid}", headers=auth(s.tok)).json()["i_am_seller"] is True
    for bad in ({"reserve_lakh": 5}, {"duration_hours": 5}, {"reserve_lakh": 10001}):
        r = client.post("/v1/market/auctions", headers=auth(s.tok, s.key()), json={**body, **bad})
        assert r.status_code == 422
    other = mk()
    r = client.post("/v1/market/auctions", headers=auth(other.tok, other.key()), json=body)
    assert r.status_code == 404  # not their player


def test_cannot_list_below_16_or_twice(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s = mk()
    with engine.begin() as c:
        c.execute(text("update players set starter_lock_until=null where club_id=:c"), {"c": s.cid})
    ids = [p["id"] for p in client.get("/v1/club/roster", headers=auth(s.tok)).json()["players"]]
    results = []
    for pid in ids[:4]:
        r = client.post("/v1/market/auctions", headers=auth(s.tok, s.key()),
                        json={"player_id": pid, "reserve_lakh": 100, "duration_hours": 2})
        results.append((r.status_code, r.json().get("code")))
    # 18 -> 16 allowed for at most two (and only if the squad stays legal); the rest are refused.
    assert sum(1 for c, _ in results if c == 201) <= 2
    assert any(code == "ROSTER_INVALID" for _, code in results)
    again = client.post("/v1/market/auctions", headers=auth(s.tok, s.key()),
                        json={"player_id": ids[0], "reserve_lakh": 100, "duration_hours": 2})
    assert again.status_code == 409


def test_first_bid_escrows_max_and_loser_is_not_held(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a, b = mk(), mk(), mk()
    aid = _list(client, engine, s, reserve=100)
    low = a.bid(aid, 50)
    assert low.status_code == 422 and low.json()["code"] == "BID_TOO_LOW"
    r = a.bid(aid, 300)
    assert r.status_code == 200 and r.json()["leading"] and r.json()["current_price_lakh"] == 100
    assert a.wallet()["purse_reserved"] == 300 and a.wallet()["purse_available"] == 3700
    r2 = b.bid(aid, 200)  # loses to 300: price = min(300, max(100, 200+10)) = 210, nothing held
    assert r2.status_code == 200 and r2.json()["leading"] is False
    assert r2.json()["current_price_lakh"] == 210 and r2.json()["my_escrow_lakh"] == 0
    assert b.wallet()["purse_reserved"] == 0 and b.wallet()["purse_available"] == 4000
    assert a.auction(aid)["i_am_leading"] is True and b.auction(aid)["i_am_leading"] is False
    assert b.auction(aid)["my_max_lakh"] == 200
    assert s.auction(aid)["my_max_lakh"] is None  # seller sees no one's maximum


def test_higher_max_takes_lead_and_releases_old_escrow(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a, b = mk(), mk(), mk()
    aid = _list(client, engine, s, reserve=100)
    assert a.bid(aid, 300).status_code == 200
    r = b.bid(aid, 500)
    assert r.status_code == 200 and r.json()["leading"] is True
    assert r.json()["current_price_lakh"] == 310  # second max 300 + 10
    assert a.wallet()["purse_reserved"] == 0 and a.wallet()["purse_available"] == 4000
    assert b.wallet()["purse_reserved"] == 500 and b.wallet()["purse_available"] == 3500
    with engine.begin() as c:
        assert c.execute(text("select count(*) from reservations where auction_id=:a and "
                              "status='active'"), {"a": aid}).scalar_one() == 1
        out = c.execute(text("select count(*) from outbox where topic like 'club:%' and "
                             "kind='bid.outbid'")).scalar_one()
        assert out >= 1


def test_equal_max_earliest_wins_and_leader_can_raise(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a, b = mk(), mk(), mk()
    aid = _list(client, engine, s, reserve=100)
    assert a.bid(aid, 400).status_code == 200
    tie = b.bid(aid, 400)
    assert tie.status_code == 200 and tie.json()["leading"] is False
    assert tie.json()["current_price_lakh"] == 400
    assert a.bid(aid, 350).status_code == 422  # max can only increase
    up = a.bid(aid, 600)
    assert up.status_code == 200 and up.json()["leading"] is True
    assert a.wallet()["purse_reserved"] == 600 and a.wallet()["purse_available"] == 3400


def test_rejections(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a, b = mk(), mk(), mk()
    aid = _list(client, engine, s, reserve=100)
    assert s.bid(aid, 200).status_code == 403
    broke = a.bid(aid, 5000)
    assert broke.status_code == 409 and broke.json()["code"] == "INSUFFICIENT_FUNDS"
    assert a.wallet()["purse_reserved"] == 0
    # slot cap: 22 players leaves no room for a leading bid
    with engine.begin() as c:
        c.execute(text(
            "insert into players (club_id,name,role,batting,bowling,fielding,pace_handling,"
            "spin_handling,power,accuracy,composure,rating,potential,age,retire_age) "
            "select club_id,name||'x',role,batting,bowling,fielding,pace_handling,spin_handling,"
            "power,accuracy,composure,rating,potential,age,retire_age from players "
            "where club_id=:c limit 4"), {"c": b.cid})
    full = b.bid(aid, 200)
    assert full.status_code == 409 and full.json()["code"] == "NO_SLOT"
    with engine.begin() as c:  # closed auction
        c.execute(text("update auctions set original_end_at=now()-interval '1 second', "
                       "end_at=now()-interval '1 second' where id=:a"), {"a": aid})
    closed = a.bid(aid, 200)
    assert closed.status_code == 409 and closed.json()["code"] == "AUCTION_CLOSED"


def test_late_bid_extends_with_cap(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a = mk(), mk()
    aid = _list(client, engine, s, reserve=100)
    with engine.begin() as c:
        c.execute(text("update auctions set original_end_at=now()+interval '10 seconds', "
                       "end_at=now()+interval '10 seconds' where id=:a"), {"a": aid})
    r = a.bid(aid, 200)
    assert r.status_code == 200 and r.json()["extended"] is True
    left = (datetime.fromisoformat(r.json()["end_at"]) - datetime.now(UTC)).total_seconds()
    assert 20 < left <= 31


def test_cancel_only_before_bids(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a = mk(), mk()
    one, two = _list(client, engine, s), None
    assert client.post(f"/v1/market/auctions/{one}/cancel", headers=auth(a.tok, a.key())).status_code == 404
    ok = client.post(f"/v1/market/auctions/{one}/cancel", headers=auth(s.tok, s.key()))
    assert ok.status_code == 200 and ok.json()["status"] == "cancelled"
    pid = client.get("/v1/club/roster", headers=auth(s.tok)).json()["players"][-1]["id"]
    two = client.post("/v1/market/auctions", headers=auth(s.tok, s.key()),
                      json={"player_id": pid, "reserve_lakh": 100, "duration_hours": 2}).json()["id"]
    assert a.bid(two, 200).status_code == 200
    late = client.post(f"/v1/market/auctions/{two}/cancel", headers=auth(s.tok, s.key()))
    assert late.status_code == 409 and late.json()["code"] == "BIDS_EXIST"


def test_bid_idempotent_and_public_view_is_clean(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a, b = mk(), mk(), mk()
    aid = _list(client, engine, s, reserve=100)
    assert a.bid(aid, 300, "same-key-0001").status_code == 200
    rep = a.bid(aid, 300, "same-key-0001")
    assert rep.status_code == 200 and rep.headers["Idempotent-Replayed"] == "true"
    assert b.auction(aid)["bid_count"] == 1
    mism = a.bid(aid, 400, "same-key-0001")
    assert mism.status_code == 409 and mism.json()["code"] == "IDEMPOTENCY_KEY_REUSED"
    view = client.get(f"/v1/market/auctions/{aid}", headers=auth(b.tok)).text
    for leak in ("leading_club", "club_id", "retire_age", '"300"', "seed"):
        assert leak not in view
    lst = client.get("/v1/market/auctions?limit=1", headers=auth(b.tok)).json()
    assert any(i["id"] == aid for i in lst["items"]) or lst["next_cursor"] is not None
    assert client.get("/v1/market/auctions?cursor=garbage", headers=auth(b.tok)).status_code == 422
    assert any(i["id"] == aid for i in client.get("/v1/me/bids", headers=auth(a.tok)).json())
    assert any(i["id"] == aid for i in client.get("/v1/me/listings", headers=auth(s.tok)).json())


def test_ten_bidders_race_keeps_escrow_exact(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s = mk()
    bidders = [mk() for _ in range(10)]
    aid = _list(client, engine, s, reserve=100)
    maxes = [200 * (i + 1) for i in range(10)]

    def go(i: int) -> int:
        return bidders[i].bid(aid, maxes[i]).status_code  # type: ignore[no-any-return]

    with ThreadPoolExecutor(10) as ex:
        codes = list(ex.map(go, range(10)))
    assert set(codes) <= {200, 422}, codes
    assert codes[9] == 200  # the highest maximum always qualifies
    top = bidders[9]
    assert top.auction(aid)["i_am_leading"] is True
    with engine.begin() as c:
        held = c.execute(text("select coalesce(sum(la.balance),0) from ledger_accounts la join "
                              "clubs cl on cl.id=la.club_id where la.currency='purse' and "
                              "la.kind='escrow' and cl.id = any(cast(:ids as uuid[]))"),
                         {"ids": [b.cid for b in bidders]}).scalar_one()
        assert held == 2000  # only the leader's maximum is held
        for b in bidders:
            tot = c.execute(text("select sum(balance) from ledger_accounts where club_id=:c and "
                                 "currency='purse'"), {"c": b.cid}).scalar_one()
            assert tot == 4000  # nothing created or lost
        assert c.execute(text("select count(*) from reservations where auction_id=:a and "
                              "status='active'"), {"a": aid}).scalar_one() == 1


def test_bid_history_is_append_only(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a = mk(), mk()
    aid = _list(client, engine, s)
    assert a.bid(aid, 200).status_code == 200
    from sqlalchemy.exc import DBAPIError
    with pytest.raises(DBAPIError), engine.begin() as c:
        c.execute(text("update bid_history set max_lakh=1 where auction_id=:a"), {"a": aid})
    with pytest.raises(DBAPIError), engine.begin() as c:
        c.execute(text("delete from bid_history where auction_id=:a"), {"a": aid})
