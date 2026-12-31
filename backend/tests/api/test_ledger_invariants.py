# ruff: noqa: F811
"""Ledger invariants must hold after real money flows, not only after direct inserts."""
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.api.conftest import auth
from tests.api.test_auctions import _list
from tests.api.test_settlement import _end, _settle, mk  # noqa: F401  (mk is a pytest fixture)


def _assert_ledger_sound(engine: Engine) -> None:
    with engine.begin() as c:
        unbalanced = c.execute(text(
            "select tx_id, currency, sum(delta) from journal_entries group by tx_id, currency "
            "having sum(delta) <> 0")).all()
        assert unbalanced == [], f"journal transactions that do not sum to zero: {unbalanced}"
        drift = c.execute(text(
            "select a.id, a.balance, coalesce(sum(e.delta),0) from ledger_accounts a "
            "left join journal_entries e on e.account_id=a.id group by a.id, a.balance "
            "having a.balance <> coalesce(sum(e.delta),0)")).all()
        assert drift == [], f"account balances that differ from their entries: {drift}"
        mixed = c.execute(text(
            "select count(*) from journal_entries e join ledger_accounts a on a.id=e.account_id "
            "where e.currency <> a.currency")).scalar_one()
        assert mixed == 0, "an entry crossed currencies"
        for cur in ("purse", "coins"):
            total = c.execute(text(
                "select coalesce(sum(balance),0) from ledger_accounts where currency=:c"), {"c": cur}).scalar_one()
            assert total == 0, f"{cur} is not conserved across all accounts: {total}"


def test_ledger_sound_after_auction_sale(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a, b = mk(), mk(), mk()
    _assert_ledger_sound(engine)
    aid = _list(client, engine, s, reserve=100)
    assert a.bid(aid, 300).status_code == 200
    assert b.bid(aid, 200).status_code == 200
    _assert_ledger_sound(engine)  # reservations held mid-auction
    _end(engine, aid)
    assert _settle(engine, aid) == "sold"
    _assert_ledger_sound(engine)  # sale, fee burn, released reservations
    assert _settle(engine, aid) == "already_done"
    _assert_ledger_sound(engine)  # duplicate settlement adds nothing


def test_ledger_sound_after_expired_auction(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s = mk()
    aid = _list(client, engine, s, reserve=100)
    _end(engine, aid)
    assert _settle(engine, aid) == "expired"
    _assert_ledger_sound(engine)
    r = client.get("/v1/wallet", headers=auth(s.tok))
    assert r.status_code == 200
