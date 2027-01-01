import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.core.money import fee_lakh
from app.db import run_in_transaction
from app.domains.market import feeder
from app.domains.market.settlement import settle_auction
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr


@pytest.fixture
def mk(client: TestClient, token):  # type: ignore[no-untyped-def]
    def make() -> Mgr:
        t = token()
        r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        assert r.status_code == 201
        return Mgr(client, t, r.json()["id"])
    return make


def _list_bn(client: TestClient, engine: Engine, m: Mgr, reserve: int, buy_now: int | None,
             idx: int = -1) -> str:
    with engine.begin() as c:
        c.execute(text("update players set starter_lock_until=null where club_id=:c"), {"c": m.cid})
    pid = client.get("/v1/club/roster", headers=auth(m.tok)).json()["players"][idx]["id"]
    body = {"player_id": pid, "reserve_lakh": reserve, "duration_hours": 24}
    if buy_now is not None:
        body["buy_now_lakh"] = buy_now
    r = client.post("/v1/market/auctions", headers=auth(m.tok, m.key()), json=body)
    assert r.status_code in (201, 422), r.text
    return r.json()["id"] if r.status_code == 201 else r.text  # type: ignore[no-any-return]


def _buy(m: Mgr, aid: str, key: str | None = None):  # type: ignore[no-untyped-def]
    return m.c.post(f"/v1/market/auctions/{aid}/buy-now", json={}, headers=auth(m.tok, key or m.key()))


def test_buy_now_validation(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s = mk()
    assert "Buy Now" in _list_bn(client, engine, s, 100, 100)
    assert "Buy Now" in _list_bn(client, engine, s, 100, 20001)
    aid = _list_bn(client, engine, s, 100, 500)
    assert client.get(f"/v1/market/auctions/{aid}", headers=auth(s.tok)).json()["buy_now_lakh"] == 500


def test_buy_now_sells_instantly_and_conserves_money(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b = mk(), mk()
    aid = _list_bn(client, engine, s, 100, 500)
    r = _buy(b, aid, "bn-key-000001")
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "sold"
    assert b.wallet()["purse_available"] == 4000 - 500 and b.wallet()["purse_reserved"] == 0
    assert s.wallet()["purse_available"] == 4000 + 500 - fee_lakh(500)
    again = _buy(b, aid, "bn-key-000001")  # same key: replay, no second charge
    assert again.status_code == 200 and again.headers.get("Idempotent-Replayed") == "true"
    assert b.wallet()["purse_available"] == 3500
    assert _buy(mk(), aid).status_code == 409  # already sold


def test_buy_now_rejected_after_bid_self_and_funds(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a, b = mk(), mk(), mk()
    aid = _list_bn(client, engine, s, 100, 500)
    assert _buy(s, aid).status_code == 403
    assert a.bid(aid, 150).status_code == 200
    r = _buy(b, aid)
    assert r.status_code == 409 and r.json()["code"] == "BUY_NOW_UNAVAILABLE"
    assert client.get(f"/v1/market/auctions/{aid}", headers=auth(b.tok)).json()["buy_now_lakh"] is None
    aid2 = _list_bn(client, engine, s, 100, 9000, -2)  # more than the 4000 purse
    assert _buy(b, aid2).status_code == 409
    assert b.wallet()["purse_available"] == 4000
    plain = _list_bn(client, engine, mk(), 100, None)
    r = _buy(b, plain)
    assert r.status_code == 409 and r.json()["code"] == "BUY_NOW_UNAVAILABLE"


def _feed(engine: Engine) -> dict:  # type: ignore[type-arg]
    return run_in_transaction(engine, feeder.feed_system_lots)


def test_feeder_respects_quota_and_open_cap(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    mk(), mk()  # ensure free slots exist
    with engine.begin() as c:
        c.execute(text("delete from market_cycles"))
    r1 = _feed(engine)
    assert 0 < r1["issued"] <= feeder.BATCH
    with engine.begin() as c:
        n = c.execute(text("select count(*) from auctions where kind='system' and status='open'")).scalar_one()
        issued = c.execute(text("select issued from market_cycles where week=:w"), {"w": r1["week"]}).scalar_one()
        assert n <= feeder.MAX_OPEN and issued == r1["issued"] + r1["issued_before"]
        row = c.execute(text("select a.reserve_lakh, a.seller_club_id, p.status, p.club_id from auctions a "
                             "join players p on p.id=a.player_id where a.kind='system' limit 1")).one()
        assert row.reserve_lakh == 400 and row.seller_club_id is None
        assert row.status == "system_pool" and row.club_id is None
    for _ in range(20):
        _feed(engine)
    with engine.begin() as c:
        q, iss = c.execute(text("select quota, issued from market_cycles where week=:w"),
                           {"w": r1["week"]}).one()
        assert iss <= q
        assert c.execute(text("select count(*) from auctions where kind='system' and status='open'")
                         ).scalar_one() <= feeder.MAX_OPEN


def test_feeder_rotates_roles(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    for _ in range(3):
        mk()
    with engine.begin() as c:
        c.execute(text("delete from market_cycles"))
    _feed(engine)
    with engine.begin() as c:
        roles = [r.role for r in c.execute(text(
            "select p.role from auctions a join players p on p.id=a.player_id "
            "where a.kind='system' and a.status='open'"))]
    assert len(set(roles)) >= min(len(roles), 3)


def test_system_lot_sale_burns_price_and_assigns_player(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    b = mk()
    with engine.begin() as c:
        c.execute(text("delete from market_cycles"))
    _feed(engine)
    with engine.begin() as c:
        aid = str(c.execute(text("select a.id from auctions a where a.kind='system' and a.status='open' "
                                 "order by a.created_at desc limit 1")).scalar_one())
        pid = c.execute(text("select player_id from auctions where id=:a"), {"a": aid}).scalar_one()
        c.execute(text("update players set status='system_pool', club_id=null where id=:p"), {"p": pid})
    assert b.bid(aid, 450).status_code == 200
    r = _buy_end(engine, aid)
    assert r == "sold"
    assert b.wallet()["purse_available"] == 4000 - 400 and b.wallet()["purse_reserved"] == 0
    with engine.begin() as c:
        row = c.execute(text("select status, club_id from players where id=:p"), {"p": pid}).one()
        assert row.status == "owned" and str(row.club_id) == b.cid
        assert c.execute(text("select balance from ledger_accounts where system_key='system_lot_sink'")
                         ).scalar_one() >= 400
        assert c.execute(text("select coalesce(sum(balance),0) from ledger_accounts where currency='purse'")
                         ).scalar_one() == 0


def _buy_end(engine: Engine, aid: str) -> str:
    with engine.begin() as c:
        c.execute(text("update auctions set original_end_at=now()-interval '1 second', "
                       "end_at=now()-interval '1 second' where id=:a"), {"a": aid})
    return run_in_transaction(engine, lambda c: settle_auction(c, uuid.UUID(aid)))


def test_unbid_system_lot_returns_player_to_pool_and_is_reused(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    mk()
    with engine.begin() as c:
        c.execute(text("delete from market_cycles"))
    _feed(engine)
    with engine.begin() as c:
        aid = str(c.execute(text("select id from auctions where kind='system' and status='open' "
                                 "limit 1")).scalar_one())
        pid = c.execute(text("select player_id from auctions where id=:a"), {"a": aid}).scalar_one()
    assert _buy_end(engine, aid) == "expired"
    with engine.begin() as c:
        assert c.execute(text("select status from players where id=:p"), {"p": pid}).scalar_one() == "system_pool"
        minted_before = c.execute(text("select count(*) from player_history where reason='system_mint'")).scalar_one()
    taken = run_in_transaction(engine, lambda c: [feeder._take_player(c, _role(c, pid))])
    assert taken[0] == pid  # reused before minting
    with engine.begin() as c:
        assert c.execute(text("select count(*) from player_history where reason='system_mint'")).scalar_one() == minted_before


def _role(c, pid):  # type: ignore[no-untyped-def]
    return c.execute(text("select role from players where id=:p"), {"p": pid}).scalar_one()


def test_seed_initial_lots_fills_to_target_idempotently(engine: Engine) -> None:
    def seed(n: int) -> dict:  # type: ignore[type-arg]
        return run_in_transaction(engine, lambda c: feeder.seed_initial_lots(c, n))

    with engine.begin() as c:  # clean slate: other tests leave open system lots behind
        c.execute(text("update auctions set status='cancelled' where kind='system' and status='open'"))
    r = seed(100)
    assert r["open_before"] == 0 and r["added"] == 100 and r["open_after"] == 100
    assert seed(100)["added"] == 0  # idempotent
    assert seed(105)["added"] == 5
    with engine.begin() as c:
        roles = c.execute(text("select p.role, count(*) n from auctions a join players p on p.id=a.player_id "
                               "where a.kind='system' and a.status='open' group by p.role")).all()
        dup = c.execute(text("select count(*) from (select player_id from auctions where status='open' "
                             "group by player_id having count(*)>1) t")).scalar_one()
    assert len(roles) >= 3 and max(r.n for r in roles) - min(r.n for r in roles) <= 1 and dup == 0
