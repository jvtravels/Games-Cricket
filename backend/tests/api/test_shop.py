import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.api.conftest import auth


@pytest.fixture
def flag(engine: Engine):  # type: ignore[no-untyped-def]
    def set_(on: bool) -> None:
        with engine.begin() as c:
            c.execute(text("update feature_flags set enabled=:o where name='shop'"), {"o": on})
    yield set_
    set_(False)


class S:
    def __init__(self, client: TestClient, tok: str) -> None:
        self.c, self.tok = client, tok

    def items(self) -> Any:
        return self.c.get("/v1/shop", headers=auth(self.tok))

    def buy(self, sku: str, key: str | None = None) -> Any:
        return self.c.post(f"/v1/shop/{sku}/buy", json={}, headers=auth(self.tok, key or uuid.uuid4().hex))

    def equip(self, sku: str) -> Any:
        return self.c.post(f"/v1/shop/{sku}/equip", json={}, headers=auth(self.tok, uuid.uuid4().hex))

    def coins(self) -> int:
        return int(self.c.get("/v1/wallet", headers=auth(self.tok)).json()["coins_available"])

    def purse(self) -> int:
        return int(self.c.get("/v1/wallet", headers=auth(self.tok)).json()["purse_available"])


@pytest.fixture
def s(client: TestClient, token):  # type: ignore[no-untyped-def]
    t = token()
    r = client.post("/v1/clubs", json={"name": f"Shop {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(t, "club-key-0001"))
    assert r.status_code == 201
    return S(client, t)


def test_off_by_default(s: S) -> None:
    assert s.items().status_code == 404
    assert s.buy("crest-saffron").status_code == 404


def test_catalogue_is_cosmetic_only_and_fixed(s: S, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    items = s.items().json()["items"]
    assert len(items) >= 6
    assert {i["kind"] for i in items} <= {"crest", "banner"}
    assert all(i["price_coins"] >= 0 and not i["owned"] for i in items)


def test_buy_spends_coins_only_and_ledger_balances(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    item = s.items().json()["items"][0]
    coins, purse = s.coins(), s.purse()
    r = s.buy(item["sku"])
    assert r.status_code == 200, r.text
    assert s.coins() == coins - item["price_coins"] and s.purse() == purse
    assert any(i["owned"] for i in s.items().json()["items"] if i["sku"] == item["sku"])
    with engine.begin() as c:
        rows = c.execute(text("select t.id, sum(e.delta) s, count(*) n from journal_tx t join journal_entries e "
                              "on e.tx_id=t.id where t.source='shop' group by t.id")).all()
    assert rows and all(x.s == 0 and x.n == 2 for x in rows)


def test_cannot_buy_twice_or_with_same_key_twice(s: S, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    sku = s.items().json()["items"][0]["sku"]
    k = uuid.uuid4().hex
    a, b = s.buy(sku, k), s.buy(sku, k)
    assert a.status_code == b.status_code == 200 and b.headers["Idempotent-Replayed"] == "true"
    coins = s.coins()
    assert s.buy(sku).status_code == 409  # fresh key, already owned
    assert s.coins() == coins


def test_insufficient_coins_and_unknown_sku(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    assert s.buy("nope").status_code == 404
    with engine.begin() as c:
        c.execute(text("insert into shop_items (sku,kind,name,price_coins) values ('test-pricey','crest','Pricey',100000) "
                       "on conflict do nothing"))
    try:
        assert s.buy("test-pricey").status_code == 409
    finally:
        with engine.begin() as c:
            c.execute(text("delete from shop_items where sku='test-pricey'"))


def test_equip_requires_ownership_and_one_per_kind(s: S, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    items = [i for i in s.items().json()["items"] if i["kind"] == "crest"]
    a, b = items[0], items[1]
    assert s.equip(a["sku"]).status_code == 409  # not owned
    assert s.buy(a["sku"]).status_code == 200 and s.buy(b["sku"]).status_code == 200
    assert s.equip(a["sku"]).status_code == 200 and s.equip(b["sku"]).status_code == 200
    eq = [i["sku"] for i in s.items().json()["items"] if i["equipped"] and i["kind"] == "crest"]
    assert eq == [b["sku"]]


def test_concurrent_buys_charge_once(s: S, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    item = s.items().json()["items"][0]
    coins = s.coins()
    with ThreadPoolExecutor(6) as ex:
        codes = list(ex.map(lambda _: s.buy(item["sku"]).status_code, range(6)))
    assert codes.count(200) == 1 and codes.count(409) == 5
    assert s.coins() == coins - item["price_coins"]
