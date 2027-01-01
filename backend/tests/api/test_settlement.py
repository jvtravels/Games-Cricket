import uuid
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.core.money import fee_lakh
from app.db import run_in_transaction
from app.domains.market.settlement import handle_settle, settle_auction, settle_due
from app.workers.queue import run_once
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr, _list


@pytest.fixture
def mk(client: TestClient, token):  # type: ignore[no-untyped-def]
    def make() -> Mgr:
        t = token()
        r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        assert r.status_code == 201
        return Mgr(client, t, r.json()["id"])
    return make


def _end(engine: Engine, aid: str) -> None:
    with engine.begin() as c:
        c.execute(text("update auctions set original_end_at=now()-interval '1 second', "
                       "end_at=now()-interval '1 second' where id=:a"), {"a": aid})


def _settle(engine: Engine, aid: str) -> str:
    return run_in_transaction(engine, lambda c: settle_auction(c, uuid.UUID(aid)))


def _total(engine: Engine, club_ids: list[str]) -> int:
    with engine.begin() as c:
        return int(c.execute(text("select coalesce(sum(balance),0) from ledger_accounts where "
                                  "currency='purse' and club_id = any(cast(:i as uuid[]))"),
                             {"i": club_ids}).scalar_one())


def test_sale_moves_player_money_fee_and_lineup(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a, b = mk(), mk(), mk()
    aid = _list(client, engine, s, reserve=100)
    pid = client.get(f"/v1/market/auctions/{aid}", headers=auth(s.tok)).json()["player"]["id"]
    assert a.bid(aid, 300).status_code == 200
    assert b.bid(aid, 200).status_code == 200  # price 210, a leads
    before = _total(engine, [s.cid, a.cid, b.cid])
    assert _settle(engine, aid) == "not_due"
    _end(engine, aid)
    assert _settle(engine, aid) == "sold"
    assert _settle(engine, aid) == "already_done"  # duplicate settlement is a no-op
    fee = fee_lakh(210)
    assert a.wallet()["purse_available"] == 4000 - 210 and a.wallet()["purse_reserved"] == 0
    assert s.wallet()["purse_available"] == 4000 + 210 - fee
    assert b.wallet()["purse_available"] == 4000 and b.wallet()["purse_reserved"] == 0
    assert before - _total(engine, [s.cid, a.cid, b.cid]) == fee  # only the fee left circulation
    with engine.begin() as c:
        burn = c.execute(text("select balance from ledger_accounts where system_key='market_fee'")).scalar_one()
        assert burn >= fee
        assert c.execute(text("select club_id from players where id=:p"), {"p": pid}).scalar_one() == uuid.UUID(a.cid)
        assert c.execute(text("select count(*) from lineup_members where player_id=:p and club_id=:c"),
                         {"p": pid, "c": s.cid}).scalar_one() == 0
        assert c.execute(text("select count(*) from lineup_members where club_id=:c"), {"c": s.cid}).scalar_one() == 16
        assert c.execute(text("select status from reservations where auction_id=:a"), {"a": aid}).scalar_one() == "settled"
        assert c.execute(text("select count(*) from player_history where player_id=:p and reason='auction'"),
                         {"p": pid}).scalar_one() == 1
        assert c.execute(text("select count(*) from journal_tx where business_key=:k"),
                         {"k": f"settle:{aid}:sale"}).scalar_one() == 1
    assert len(client.get("/v1/club/roster", headers=auth(a.tok)).json()["players"]) == 19
    assert len(client.get("/v1/club/roster", headers=auth(s.tok)).json()["players"]) == 17
    st = client.get(f"/v1/market/auctions/{aid}", headers=auth(a.tok)).json()["status"]
    assert st == "sold"
    # the buyer can now bid? (auction closed) and the player is listable again by the new owner
    assert b.bid(aid, 500).status_code == 409


def test_no_bids_expires(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s = mk()
    aid = _list(client, engine, s)
    _end(engine, aid)
    assert _settle(engine, aid) == "expired"
    assert client.get(f"/v1/market/auctions/{aid}", headers=auth(s.tok)).json()["status"] == "expired"
    assert _list(client, engine, s)  # the same player can be listed again


def test_invalid_state_cancels_and_refunds(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a = mk(), mk()
    aid = _list(client, engine, s)
    assert a.bid(aid, 300).status_code == 200
    with engine.begin() as c:  # seller's squad shrinks under the listing: sale is unsafe
        c.execute(text("update players set status='retired', club_id=null where id in ("
                       "select id from players where club_id=:c and id not in "
                       "(select player_id from auctions) limit 3)"), {"c": s.cid})
    _end(engine, aid)
    assert _settle(engine, aid) == "cancelled"
    assert a.wallet()["purse_available"] == 4000 and a.wallet()["purse_reserved"] == 0
    assert client.get(f"/v1/market/auctions/{aid}", headers=auth(a.tok)).json()["status"] == "cancelled"


def test_buyer_with_full_squad_gets_refund(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a = mk(), mk()
    aid = _list(client, engine, s)
    assert a.bid(aid, 300).status_code == 200
    with engine.begin() as c:
        c.execute(text(
            "insert into players (club_id,name,role,batting,bowling,fielding,pace_handling,"
            "spin_handling,power,accuracy,composure,rating,potential,age,retire_age) "
            "select club_id,name||'y',role,batting,bowling,fielding,pace_handling,spin_handling,"
            "power,accuracy,composure,rating,potential,age,retire_age from players "
            "where club_id=:c limit 4"), {"c": a.cid})
    _end(engine, aid)
    assert _settle(engine, aid) == "cancelled"
    assert a.wallet()["purse_reserved"] == 0 and a.wallet()["purse_available"] == 4000


def test_job_handler_runs_and_reschedules_when_extended(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a = mk(), mk()
    aid = _list(client, engine, s)
    assert a.bid(aid, 200).status_code == 200
    with engine.begin() as c:
        assert c.execute(text("select count(*) from jobs where kind='auction.settle' and ref=:r"),
                         {"r": aid}).scalar_one() == 1
        c.execute(text("update jobs set run_at=now() where kind='auction.settle' and ref=:r"), {"r": aid})
    run_once(engine, {"auction.settle": handle_settle}, limit=50)  # not due yet: must reschedule
    with engine.begin() as c:
        assert c.execute(text("select count(*) from jobs where kind='auction.settle' and ref=:r"),
                         {"r": aid}).scalar_one() == 2
        c.execute(text("update jobs set run_at=now() where kind='auction.settle' and ref=:r and status='queued'"),
                  {"r": aid})
    _end(engine, aid)
    run_once(engine, {"auction.settle": handle_settle}, limit=50)
    assert client.get(f"/v1/market/auctions/{aid}", headers=auth(a.tok)).json()["status"] == "sold"


def test_sweeper_and_concurrent_settlement_are_safe(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a = mk(), mk()
    aid = _list(client, engine, s, reserve=100)
    assert a.bid(aid, 300).status_code == 200
    _end(engine, aid)
    with ThreadPoolExecutor(6) as ex:
        res = list(ex.map(lambda _: _settle(engine, aid), range(6)))
    assert res.count("sold") == 1 and res.count("already_done") == 5
    assert aid not in settle_due(engine)
    with engine.begin() as c:
        assert c.execute(text("select count(*) from journal_tx where business_key=:k"),
                         {"k": f"settle:{aid}:sale"}).scalar_one() == 1
        tot = c.execute(text("select coalesce(sum(balance),0) from ledger_accounts where currency='purse'")).scalar_one()
        assert tot == 0  # mint + clubs + burn: money is conserved


def _list_nth(client: TestClient, engine: Engine, m: Mgr, n: int, reserve: int) -> str:
    """List the n-th player from the end of the roster (so one test can hold several listings)."""
    with engine.begin() as c:
        c.execute(text("update players set starter_lock_until=null where club_id=:c"), {"c": m.cid})
    pid = client.get("/v1/club/roster", headers=auth(m.tok)).json()["players"][-n]["id"]
    r = client.post("/v1/market/auctions", headers=auth(m.tok, m.key()),
                    json={"player_id": pid, "reserve_lakh": reserve, "duration_hours": 2})
    assert r.status_code == 201, r.text
    return r.json()["id"]  # type: ignore[no-any-return]


def _sell(client: TestClient, engine: Engine, s: Mgr, b: Mgr, price: int) -> str:
    aid = _list(client, engine, s, reserve=price)
    assert b.bid(aid, price).status_code == 200
    _end(engine, aid)
    assert _settle(engine, aid) == "sold"
    return aid


def test_typical_price_is_median_of_recent_comparable_sales(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b = mk(), mk()
    with engine.begin() as c:  # the test database is shared: age out sales left by other tests
        c.execute(text("update auctions set updated_at=now()-interval '60 days' where status='sold'"))
    pid = client.get("/v1/club/roster", headers=auth(s.tok)).json()["players"][-1]["id"]
    # too few sales: no number is invented
    r0 = client.get(f"/v1/market/typical-price?player_id={pid}", headers=auth(s.tok))
    assert r0.status_code == 200 and r0.json() == {"typical_lakh": None, "low_lakh": None, "high_lakh": None,
                                                   "confidence": "none", "sample_size": 0, "window_days": 30}
    # three comparable sales at 150 / 300 / 600 lakh: the median is 300, one outlier cannot move it
    for price in (150, 300, 600):
        aid = _list(client, engine, s, reserve=price)
        pid_sold = engine.connect().execute(text("select player_id from auctions where id=:a"), {"a": aid}).scalar_one()
        with engine.begin() as c:  # make every sold player comparable to pid
            c.execute(text("update players set role=(select role from players where id=:p), "
                           "rating=(select rating from players where id=:p) where id=:q"), {"p": pid, "q": pid_sold})
        assert b.bid(aid, price).status_code == 200
        _end(engine, aid)
        assert _settle(engine, aid) == "sold"
        with engine.begin() as c:  # hand the player back so the seller can list again
            c.execute(text("update players set club_id=:s, starter_lock_until=null where id=:q"), {"s": s.cid, "q": pid_sold})
    r = client.get(f"/v1/market/typical-price?player_id={pid}", headers=auth(s.tok))
    # the middle-half range shows the spread; three sales is below the 10 needed for normal confidence
    assert r.status_code == 200 and r.json() == {"typical_lakh": 300, "low_lakh": 150, "high_lakh": 600,
                                                 "confidence": "low", "sample_size": 3, "window_days": 30}
    # a player of another role and a very different rating sees none of those sales
    with engine.begin() as c:
        other = c.execute(text("select id from players where club_id=:c and id not in ("
                               "select player_id from auctions) limit 1"), {"c": s.cid}).scalar_one()
        c.execute(text("update players set rating=(select least(rating+30,99) from players where id=:p), "
                       "role='Wicketkeeper' where id=:o and (select role from players where id=:p)<>'Wicketkeeper'"),
                  {"p": pid, "o": other})
    r2 = client.get(f"/v1/market/typical-price?player_id={other}", headers=auth(s.tok))
    assert r2.json()["typical_lakh"] is None


def test_two_clubs_cannot_move_unlimited_purse_between_each_other(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b = mk(), mk()
    _sell(client, engine, s, b, 900)  # 900 lakh moves from b to s this week
    # a listing that already starts past the weekly limit for this pair cannot be bid on by them
    high = _list_nth(client, engine, s, 1, 700)
    over = b.bid(high, 700)
    assert over.status_code == 409 and over.json()["code"] == "TRADE_CAP", over.text
    cancel = client.post(f"/v1/market/auctions/{high}/cancel", headers=auth(s.tok, s.key()))
    assert cancel.status_code == 200, cancel.text
    # a high ceiling alone is fine; the actual price decides at settlement
    low = _list_nth(client, engine, s, 1, 100)
    assert b.bid(low, 700).status_code == 200
    _end(engine, low)
    with engine.begin() as cn:  # the pair's earlier sale this week was bigger than it first looked
        cn.execute(text("update auctions set current_price_lakh=1450 where status='sold' and seller_club_id=:s"),
                   {"s": s.cid})
    assert _settle(engine, low) == "cancelled"
    assert b.wallet()["purse_reserved"] == 0  # the escrow came back, nothing moved
    assert client.get(f"/v1/market/auctions/{low}", headers=auth(b.tok)).json()["status"] == "cancelled"


def test_player_history_shows_clubs_and_auction_price_only(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b, viewer = mk(), mk(), mk()
    aid = _sell(client, engine, s, b, 420)
    pid = engine.connect().execute(text("select player_id from auctions where id=:a"), {"a": aid}).scalar_one()
    name = {c: engine.connect().execute(text("select name from clubs where id=:c"), {"c": c}).scalar_one()
            for c in (s.cid, b.cid)}
    r = client.get(f"/v1/players/{pid}/history", headers=auth(viewer.tok))  # any club may look
    assert r.status_code == 200, r.text
    ev = r.json()["events"]
    assert [e["kind"] for e in ev] == ["auction", "starter"]  # newest first
    assert ev[0]["club_name"] == name[b.cid] and ev[0]["price_lakh"] == 420 and ev[0]["label"] == "Signed at auction"
    assert ev[1]["club_name"] == name[s.cid] and ev[1]["price_lakh"] is None
    body = r.text  # nothing about bids, maxima or hidden attributes
    for hidden in ("max", "bid", "potential", "retire", "seller", "topup"):
        assert hidden not in body
    assert client.get(f"/v1/players/{uuid.uuid4()}/history", headers=auth(viewer.tok)).status_code == 404


def test_wallet_transactions_are_own_club_paged_and_labelled(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b = mk(), mk()
    aid = _sell(client, engine, s, b, 420)
    tx = lambda m, q="": client.get(f"/v1/wallet/transactions{q}", headers=auth(m.tok))
    r = tx(b)
    assert r.status_code == 200, r.text
    items = r.json()["items"]
    by = {i["label"]: i for i in items}
    assert by["Bid reserved"]["available_delta"] == -420 and by["Bid reserved"]["reserved_delta"] == 420
    assert by["Auction settled"]["reserved_delta"] == -420 and by["Auction settled"]["ref"] == aid
    assert {i["currency"] for i in items if i["label"] == "Welcome funds"} == {"purse", "coins"}
    assert "metadata" not in r.text and "price_lakh" not in r.text and "business_key" not in r.text
    # the seller sees only its own side: the sale proceeds, never the buyer's reservation
    seller = {i["label"]: i for i in tx(s).json()["items"]}
    assert "Bid reserved" not in seller and 0 < seller["Auction settled"]["available_delta"] <= 420
    # currency filter
    assert {i["currency"] for i in tx(b, "?currency=coins").json()["items"]} == {"coins"}
    # cursor paging walks every row once, newest first
    seen, cur = [], None
    while True:
        page = tx(b, "?limit=1" + (f"&cursor={cur}" if cur else "")).json()
        seen += [i["id"] for i in page["items"]]
        cur = page["next_cursor"]
        if not cur:
            break
    assert seen == [i["id"] for i in items]
    assert tx(b, "?cursor=bm9wZQ==").status_code == 422
    assert tx(b, "?currency=gold").status_code == 422
