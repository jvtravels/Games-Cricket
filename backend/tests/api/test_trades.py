import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.core.money import fee_lakh
from app.db import run_in_transaction
from app.domains.market.trades import expire_due
from app.domains.players.starter import roster_legal_without
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr


@pytest.fixture
def mk(client: TestClient, token):  # type: ignore[no-untyped-def]
    def make() -> Mgr:
        t = token()
        r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        assert r.status_code == 201
        m = Mgr(client, t, r.json()["id"])
        return m
    return make


def _unlock(engine: Engine, *ms: Mgr) -> None:
    with engine.begin() as c:
        for m in ms:
            c.execute(text("update players set starter_lock_until=null where club_id=:c"), {"c": m.cid})


def _squad(client: TestClient, m: Mgr) -> list[dict[str, Any]]:
    return client.get("/v1/club/roster", headers=auth(m.tok)).json()["players"]  # type: ignore[no-any-return]


def _post(m: Mgr, path: str, body: dict[str, Any] | None = None, key: str | None = None) -> Any:
    return m.c.post(path, json=body or {}, headers=auth(m.tok, key or m.key()))


def _offer(m: Mgr, to: Mgr, give: list[str], get: list[str], topup: int = 0, key: str | None = None) -> Any:
    return _post(m, "/v1/trades", {"to_club_id": to.cid, "give_player_ids": give,
                                   "get_player_ids": get, "topup_lakh": topup}, key)


def _pair(client: TestClient, mk, engine: Engine):  # type: ignore[no-untyped-def]
    a, b = mk(), mk()
    _unlock(engine, a, b)
    return a, b, _squad(client, a), _squad(client, b)


def test_swap_with_topup_moves_players_money_and_receipt(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b, sa, sb = _pair(client, mk, engine)
    r = _offer(a, b, [sa[-1]["id"]], [sb[-1]["id"]], topup=200)
    assert r.status_code == 201, r.text
    oid = r.json()["id"]
    fee = fee_lakh(200)
    assert a.wallet()["purse_available"] == 4000 - 200 - fee and a.wallet()["purse_reserved"] == 200 + fee
    assert r.json()["direction"] == "sent" and r.json()["fee_lakh"] == fee
    got = client.get(f"/v1/trades/{oid}", headers=auth(b.tok)).json()
    assert got["direction"] == "received" and got["fee_lakh"] == 0
    assert _post(a, f"/v1/trades/{oid}/accept").status_code == 403  # proposer cannot accept
    acc = _post(b, f"/v1/trades/{oid}/accept", key="acc-key-00001")
    assert acc.status_code == 200 and acc.json()["status"] == "accepted", acc.text
    assert _post(b, f"/v1/trades/{oid}/accept", key="acc-key-00001").headers["Idempotent-Replayed"] == "true"
    assert a.wallet()["purse_reserved"] == 0 and a.wallet()["purse_available"] == 4000 - 200 - fee
    assert b.wallet()["purse_available"] == 4200
    ids_a = {p["id"] for p in _squad(client, a)}
    ids_b = {p["id"] for p in _squad(client, b)}
    assert sb[-1]["id"] in ids_a and sa[-1]["id"] in ids_b and len(ids_a) == 18
    with engine.begin() as c:
        assert c.execute(text("select topup_lakh, fee_lakh from trade_receipts where offer_id=:o"),
                         {"o": oid}).one() == (200, fee)
        assert c.execute(text("select coalesce(sum(balance),0) from ledger_accounts where "
                              "currency='purse'")).scalar_one() == 0
        with pytest.raises(Exception, match="append-only"):
            c.execute(text("delete from trade_receipts where offer_id=:o"), {"o": oid})
    assert _post(b, f"/v1/trades/{oid}/decline").status_code == 409  # closed


def test_decline_cancel_release_escrow_and_unlock_players(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b, sa, sb = _pair(client, mk, engine)
    o1 = _offer(a, b, [], [sb[-1]["id"]], topup=300).json()["id"]  # pure purchase
    assert a.wallet()["purse_reserved"] == 300 + fee_lakh(300)
    assert _post(b, f"/v1/trades/{o1}/decline").json()["status"] == "declined"
    assert a.wallet()["purse_reserved"] == 0 and a.wallet()["purse_available"] == 4000
    o2 = _offer(a, b, [sa[-1]["id"]], [sb[-1]["id"]]).json()["id"]  # player now free again
    assert _post(b, f"/v1/trades/{o2}/cancel").status_code == 403
    assert _post(a, f"/v1/trades/{o2}/cancel").json()["status"] == "cancelled"
    assert _offer(a, b, [sa[-1]["id"]], [sb[-1]["id"]]).status_code == 201


def test_validation_and_player_locks(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b, sa, sb = _pair(client, mk, engine)
    c = mk()
    assert _offer(a, a, [sa[0]["id"]], [sa[1]["id"]]).status_code == 422
    assert _offer(a, b, [], [sb[0]["id"]]).status_code == 422  # gift of nothing
    assert _offer(a, b, [sa[0]["id"]], []).status_code == 422
    assert _offer(a, b, [sa[0]["id"], sa[1]["id"], sa[2]["id"]], [sb[0]["id"]]).status_code == 422
    assert _offer(a, b, [], [sb[0]["id"]], topup=1501).status_code == 422
    assert _offer(a, b, [sb[0]["id"]], [sa[0]["id"]]).status_code == 404  # wrong owners
    others = [mk() for _ in range(3)]
    for o in others:
        _unlock(engine, o)
    codes = [_offer(a, o, [], [_squad(client, o)[0]["id"]], topup=1400).status_code for o in others]
    assert codes == [201, 201, 409], codes  # 3 x (1400+70) exceeds the 4000 purse
    # a player in an open offer cannot be offered again or listed
    assert _offer(a, b, [sa[-1]["id"]], [sb[-1]["id"]]).status_code == 201
    assert _offer(a, c, [sa[-1]["id"]], [_squad(client, c)[0]["id"]]).status_code == 409
    r = client.post("/v1/market/auctions", headers=auth(a.tok, a.key()),
                    json={"player_id": sa[-1]["id"], "reserve_lakh": 100, "duration_hours": 2})
    assert r.status_code == 409
    # a listed player cannot be offered
    lst = client.post("/v1/market/auctions", headers=auth(b.tok, b.key()),
                      json={"player_id": sb[-2]["id"], "reserve_lakh": 100, "duration_hours": 2})
    assert lst.status_code == 201
    assert _offer(a, b, [sa[-2]["id"]], [sb[-2]["id"]]).status_code == 409
    # starter-locked players cannot be traded
    d, e = mk(), mk()
    assert _offer(d, e, [_squad(client, d)[0]["id"]], [_squad(client, e)[0]["id"]]).status_code == 409


def test_counter_closes_original_and_swaps_direction(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b, sa, sb = _pair(client, mk, engine)
    o1 = _offer(a, b, [sa[-1]["id"]], [sb[-1]["id"]], topup=100).json()["id"]
    r = _post(b, f"/v1/trades/{o1}/counter", {"give_player_ids": [sb[-1]["id"]],
                                              "get_player_ids": [sa[-1]["id"]], "topup_lakh": 0})
    assert r.status_code == 201, r.text
    assert r.json()["direction"] == "sent" and r.json()["counter_of"] == o1
    assert client.get(f"/v1/trades/{o1}", headers=auth(a.tok)).json()["status"] == "countered"
    assert a.wallet()["purse_reserved"] == 0  # original escrow released
    new = r.json()["id"]
    assert _post(a, f"/v1/trades/{new}/accept").json()["status"] == "accepted"
    assert len(client.get("/v1/trades", headers=auth(a.tok)).json()) == 2


def test_expiry_releases_and_accept_after_expiry_fails(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b, _sa, sb = _pair(client, mk, engine)
    o1 = _offer(a, b, [], [sb[-1]["id"]], topup=100).json()["id"]
    o2 = _offer(a, b, [], [sb[-2]["id"]], topup=100).json()["id"]
    with engine.begin() as c:
        c.execute(text("update trade_offers set expires_at=now()-interval '1 second' where id=:o"), {"o": o1})
        c.execute(text("update trade_offers set expires_at=now()-interval '1 second' where id=:o"), {"o": o2})
    r = _post(b, f"/v1/trades/{o1}/accept")
    assert r.status_code == 200 and r.json()["status"] == "expired"  # never executes after expiry
    assert expire_due(engine) >= 1
    assert client.get(f"/v1/trades/{o2}", headers=auth(a.tok)).json()["status"] == "expired"
    assert a.wallet()["purse_reserved"] == 0 and a.wallet()["purse_available"] == 4000
    assert sb[-1]["id"] in {p["id"] for p in _squad(client, b)}


def test_caps_squad_limits_and_outsider_access(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b, _sa, sb = _pair(client, mk, engine)
    # take two players b can spare: a random squad may not survive losing any two (e.g. both keepers)
    with engine.begin() as c:
        pair = next([x["id"], y["id"]] for i, x in enumerate(sb) for y in sb[i + 1:]
                    if roster_legal_without(c, uuid.UUID(b.cid), {x["id"], y["id"]}))
    sb = [p for p in sb if p["id"] in pair] + [p for p in sb if p["id"] not in pair]
    o = _offer(a, b, [], pair, topup=1000).json()["id"]
    assert _post(b, f"/v1/trades/{o}/accept").json()["status"] == "accepted"  # a: 18 -> 20 players
    # pair weekly purse flow now 1000; another 600 breaches the 1500 cap
    assert _offer(a, b, [], [sb[3]["id"]], topup=600).status_code == 409
    assert _offer(a, b, [], [sb[3]["id"]], topup=500).status_code == 201
    # outsider cannot read it
    x = mk()
    assert client.get(f"/v1/trades/{o}", headers=auth(x.tok)).status_code == 404
    # b is down to 16 players (the minimum)
    assert len(_squad(client, b)) == 16


def test_concurrent_accept_executes_once(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b, sa, sb = _pair(client, mk, engine)
    o = _offer(a, b, [sa[-1]["id"]], [sb[-1]["id"]], topup=50).json()["id"]

    def go(i: int) -> int:
        return _post(b, f"/v1/trades/{o}/accept", key=f"race-key-{i:04d}").status_code

    with ThreadPoolExecutor(6) as ex:
        codes = list(ex.map(go, range(6)))
    assert codes.count(200) == 1 and all(c in (200, 409) for c in codes), codes
    assert b.wallet()["purse_available"] == 4050
    with engine.begin() as c:
        assert c.execute(text("select count(*) from trade_receipts where offer_id=:o"), {"o": o}).scalar_one() == 1
    run_in_transaction(engine, lambda c: None)


def test_other_club_tradable_players_listing(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b = mk(), mk()
    # starter-locked: nothing is tradable yet
    r = client.get(f"/v1/clubs/{b.cid}/players", headers=auth(a.tok))
    assert r.status_code == 200 and r.json() == []
    _unlock(engine, b)
    r = client.get(f"/v1/clubs/{b.cid}/players", headers=auth(a.tok))
    assert r.status_code == 200
    ids = {p["id"] for p in r.json()}
    assert ids == {p["id"] for p in _squad(client, b)}
    assert all(p["tradable"] for p in r.json())
    assert "seed" not in r.json()[0]
    # your own club and unknown clubs are not listable here
    assert client.get(f"/v1/clubs/{a.cid}/players", headers=auth(a.tok)).status_code == 404
    assert client.get(f"/v1/clubs/{uuid.uuid4()}/players", headers=auth(a.tok)).status_code == 404
    assert client.get(f"/v1/clubs/{b.cid}/players").status_code == 401


def _flag(engine: Engine, on: bool) -> None:
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=:o where name='receive_cap'"), {"o": on})


def test_receive_cap_flag_is_off_by_default_and_limits_when_on(client: TestClient, mk, engine: Engine,  # type: ignore[no-untyped-def]
                                                               monkeypatch: pytest.MonkeyPatch) -> None:
    from app.config import settings
    with engine.begin() as c:
        assert c.execute(text("select enabled from feature_flags where name='receive_cap'")).scalar_one() is False
    monkeypatch.setattr(settings, "receive_cap_lakh", 300)
    a, b, sa, sb = _pair(client, mk, engine)
    # off: a 200 L top-up is fine and the second one too (pair cap is far higher)
    o1 = _offer(a, b, [sa[-1]["id"]], [sb[-1]["id"]], topup=200).json()["id"]
    assert _post(b, f"/v1/trades/{o1}/accept").status_code == 200
    _flag(engine, True)
    try:
        # on: b already received 200 of 300, so another 200 is refused (proposer a pays, b receives)
        r = _offer(a, b, [sa[-2]["id"]], [sb[-2]["id"]], topup=200)
        assert r.status_code == 409 and r.json()["code"] == "TRADE_CAP", r.text
        # within the limit is fine, and the payer is not limited by what they pay
        assert _offer(a, b, [sa[-2]["id"]], [sb[-2]["id"]], topup=100).status_code == 201
        # the direction matters: b paying a is not receiving for b
        assert _offer(b, a, [sb[-3]["id"]], [sa[-3]["id"]], topup=250).status_code == 201
    finally:
        _flag(engine, False)


def test_outsider_gets_uniform_404_on_every_trade_action(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    a, b, sa, sb = _pair(client, mk, engine)
    oid = _offer(a, b, [sa[-1]["id"]], [sb[-1]["id"]], topup=50).json()["id"]
    x = mk()
    for action in ("accept", "decline", "cancel"):
        real = _post(x, f"/v1/trades/{oid}/{action}")
        fake = _post(x, f"/v1/trades/{uuid.uuid4()}/{action}")
        assert real.status_code == fake.status_code == 404, (action, real.text)
        assert real.json()["code"] == fake.json()["code"] == "NOT_FOUND"
        assert real.json()["message"] == fake.json()["message"]
    body = {"give_player_ids": [], "get_player_ids": [sa[0]["id"]], "topup_lakh": 10}
    real = _post(x, f"/v1/trades/{oid}/counter", body)
    fake = _post(x, f"/v1/trades/{uuid.uuid4()}/counter", body)
    assert real.status_code == fake.status_code == 404
    assert real.json()["message"] == fake.json()["message"]
    # nothing changed for the two parties
    assert client.get(f"/v1/trades/{oid}", headers=auth(a.tok)).json()["status"] == "open"


def test_outsider_is_refused_before_any_trade_lock(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    """A non-party must not queue on (or learn anything from) the offer's lock."""
    import threading

    from app.db import lock_resources

    a, b, sa, sb = _pair(client, mk, engine)
    oid = _offer(a, b, [sa[-1]["id"]], [sb[-1]["id"]]).json()["id"]
    x = mk()
    out: list[int] = []
    t = threading.Thread(target=lambda: out.append(_post(x, f"/v1/trades/{oid}/accept").status_code))
    with engine.begin() as c:  # a party's transaction holds the offer lock
        lock_resources(c, [("trade", oid)])
        t.start()
        t.join(timeout=5)
        finished_while_locked = not t.is_alive()
    t.join(timeout=30)
    assert finished_while_locked, "outsider request waited on the offer lock"
    assert out == [404]
