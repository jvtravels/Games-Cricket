# ruff: noqa: F811
"""Idempotency and race gaps found in the test-gap review (trades, buy-now, listing)."""
from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.api.conftest import auth
from tests.api.test_auctions import mk  # noqa: F401  (fixture)
from tests.api.test_buy_now_feeder import _buy, _list_bn
from tests.api.test_trades import _offer, _pair, _post
from tests.api.test_trades import mk as mk_trade  # noqa: F401  (fixture)


def test_trade_offer_replay_creates_one_offer_and_one_escrow(client: TestClient, mk_trade, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b, sa, sb = _pair(client, mk_trade, engine)
    first = _offer(a, b, [sa[-1]["id"]], [sb[-1]["id"]], topup=100, key="offer-key-0001")
    assert first.status_code == 201, first.text
    held = a.wallet()["purse_reserved"]
    again = _offer(a, b, [sa[-1]["id"]], [sb[-1]["id"]], topup=100, key="offer-key-0001")
    assert again.status_code == 201 and again.headers.get("Idempotent-Replayed") == "true"
    assert again.json()["id"] == first.json()["id"]
    assert a.wallet()["purse_reserved"] == held
    with engine.begin() as c:
        n = c.execute(text("select count(*) from trade_offers where proposer_club_id=:c"), {"c": a.cid}).scalar_one()
    assert n == 1
    changed = _offer(a, b, [sa[-1]["id"]], [sb[-1]["id"]], topup=200, key="offer-key-0001")
    assert changed.status_code == 409 and changed.json()["code"] == "IDEMPOTENCY_KEY_REUSED"
    assert a.wallet()["purse_reserved"] == held


def test_trade_accept_replay_moves_money_once(client: TestClient, mk_trade, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b, sa, sb = _pair(client, mk_trade, engine)
    oid = _offer(a, b, [sa[-1]["id"]], [sb[-1]["id"]], topup=50).json()["id"]
    r1 = _post(b, f"/v1/trades/{oid}/accept", key="accept-key-0001")
    r2 = _post(b, f"/v1/trades/{oid}/accept", key="accept-key-0001")
    assert r1.status_code == 200 and r2.status_code == 200
    assert r2.headers.get("Idempotent-Replayed") == "true"
    assert b.wallet()["purse_available"] == 4050
    # a fresh key on an already-accepted offer is rejected, not executed twice
    assert _post(b, f"/v1/trades/{oid}/accept", key="accept-key-0002").status_code == 409
    assert b.wallet()["purse_available"] == 4050


def test_same_key_from_two_principals_does_not_collide(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, x, y = mk(), mk(), mk()
    aid = _list_bn(client, engine, s, 100, None)
    rx = x.bid(aid, 300, "shared-key-0001")
    ry = y.bid(aid, 200, "shared-key-0001")
    assert rx.status_code == 200 and ry.status_code == 200
    assert ry.headers.get("Idempotent-Replayed") != "true"
    assert client.get(f"/v1/market/auctions/{aid}", headers=auth(s.tok)).json()["bid_count"] == 2


def test_concurrent_buy_now_sells_once(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s = mk()
    buyers = [mk() for _ in range(5)]
    aid = _list_bn(client, engine, s, 100, 500)

    def go(i: int) -> int:
        return _buy(buyers[i], aid).status_code

    with ThreadPoolExecutor(5) as ex:
        codes = list(ex.map(go, range(5)))
    assert codes.count(200) == 1 and all(c in (200, 409) for c in codes), codes
    charged = [b for b in buyers if b.wallet()["purse_available"] == 4000 - 500]
    assert len(charged) == 1
    assert all(b.wallet()["purse_available"] in (4000, 3500) and b.wallet()["purse_reserved"] == 0 for b in buyers)


def test_concurrent_listing_of_same_player_creates_one_auction(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s = mk()
    with engine.begin() as c:
        c.execute(text("update players set starter_lock_until=null where club_id=:c"), {"c": s.cid})
    pid = client.get("/v1/club/roster", headers=auth(s.tok)).json()["players"][-1]["id"]

    def go(i: int) -> int:
        return client.post("/v1/market/auctions", headers=auth(s.tok, f"list-key-{i:04d}"),
                           json={"player_id": pid, "reserve_lakh": 100, "duration_hours": 2}).status_code

    with ThreadPoolExecutor(5) as ex:
        codes = list(ex.map(go, range(5)))
    assert codes.count(201) == 1 and all(c in (201, 409) for c in codes), codes
    with engine.begin() as c:
        n = c.execute(text("select count(*) from auctions where player_id=:p and status='open'"), {"p": pid}).scalar_one()
    assert n == 1


def test_deterministic_rejection_is_stored_and_replayed(client: TestClient, mk_trade, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b, sa, sb = _pair(client, mk_trade, engine)
    oid = _offer(a, b, [sa[-1]["id"]], [sb[-1]["id"]]).json()["id"]
    first = _post(a, f"/v1/trades/{oid}/accept", key="reject-key-0001")  # proposer cannot accept
    assert first.status_code == 403 and first.json()["code"] == "FORBIDDEN"
    again = _post(a, f"/v1/trades/{oid}/accept", key="reject-key-0001")
    assert again.status_code == 403 and again.json()["code"] == "FORBIDDEN"
    assert again.json()["message"] == first.json()["message"]
    with engine.begin() as c:
        row = c.execute(text("select http_status from request_receipts where idempotency_key='reject-key-0001' "
                             "and operation=:o"), {"o": f"POST /v1/trades/{oid}/accept"}).one()
    assert row.http_status == 403
    assert client.get(f"/v1/trades/{oid}", headers=auth(a.tok)).json()["status"] == "open"
