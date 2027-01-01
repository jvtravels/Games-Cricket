import uuid

import pytest
from sqlalchemy import Engine, text
from sqlalchemy.exc import DBAPIError

from app.core.errors import ApiError, Reason
from app.core.idempotency import run_idempotent
from app.domains.wallet.ledger import Entry, balance, ensure_club_accounts, post, system_account


def _club(conn) -> uuid.UUID:  # type: ignore[no-untyped-def]
    acc = conn.execute(text("insert into accounts (auth_subject) values (:s) returning id"),
                       {"s": str(uuid.uuid4())}).scalar_one()
    name = f"club-{uuid.uuid4().int % 10**12:012d}"
    return conn.execute(
        text("insert into clubs (account_id,name,name_normalized,city) values (:a,:n,:n,'Pune') "
             "returning id"), {"a": acc, "n": name}).scalar_one()


def _welcome(conn, club):  # type: ignore[no-untyped-def]
    accts = ensure_club_accounts(conn, club)
    mint = system_account(conn, "mint", "purse", "mint")
    post(conn, business_key=f"welcome:{club}", currency="purse", source="welcome",
         reason="welcome", actor="system",
         entries=[Entry(mint, -4000), Entry(accts[("purse", "available")], 4000)])
    return accts, mint


def test_welcome_mint_balances_and_is_idempotent(engine: Engine) -> None:
    with engine.begin() as c:
        club = _club(c)
        accts, mint = _welcome(c, club)
        _, created = post(c, business_key=f"welcome:{club}", currency="purse", source="welcome",
                          reason="welcome", actor="system",
                          entries=[Entry(mint, -4000), Entry(accts[("purse", "available")], 4000)])
        assert created is False
        assert balance(c, accts[("purse", "available")]) == 4000


def test_unbalanced_and_negative_rejected_and_rolled_back(engine: Engine) -> None:
    with engine.begin() as c:
        club = _club(c)
        accts, _ = _welcome(c, club)
    av = accts[("purse", "available")]
    esc = accts[("purse", "escrow")]
    with pytest.raises(ApiError) as e, engine.begin() as c:
        post(c, business_key=f"over:{av}", currency="purse", source="t", reason="t", actor="t",
             entries=[Entry(av, -4001), Entry(esc, 4001)])
    assert e.value.code == Reason.INSUFFICIENT_FUNDS
    with engine.begin() as c:
        assert balance(c, av) == 4000 and balance(c, esc) == 0
        assert c.execute(text("select count(*) from journal_tx where business_key=:b"),
                         {"b": f"over:{av}"}).scalar_one() == 0


def test_db_rejects_unbalanced_even_bypassing_service(engine: Engine) -> None:
    with engine.begin() as c:
        club = _club(c)
        accts, _ = _welcome(c, club)
    av = accts[("purse", "available")]
    with pytest.raises(DBAPIError), engine.begin() as c:
        tx = c.execute(text("insert into journal_tx (business_key,currency,source,reason,actor) "
                            "values (:b,'purse','x','x','x') returning id"),
                       {"b": uuid.uuid4().hex}).scalar_one()
        c.execute(text("insert into journal_entries (tx_id,account_id,currency,delta) "
                       "values (:t,:a,'purse',-5)"), {"t": tx, "a": av})


def test_currency_isolation_enforced_by_fk(engine: Engine) -> None:
    with engine.begin() as c:
        club = _club(c)
        accts, _ = _welcome(c, club)
    coins = accts[("coins", "available")]
    with pytest.raises(DBAPIError), engine.begin() as c:
        tx = c.execute(text("insert into journal_tx (business_key,currency,source,reason,actor) "
                            "values (:b,'purse','x','x','x') returning id"),
                       {"b": uuid.uuid4().hex}).scalar_one()
        c.execute(text("insert into journal_entries (tx_id,account_id,currency,delta) "
                       "values (:t,:a,'purse',5)"), {"t": tx, "a": coins})


@pytest.mark.parametrize("sql", [
    "update ledger_accounts set balance = balance + 1",
    "update journal_tx set reason='x'",
    "delete from journal_entries",
    "truncate journal_tx cascade",
])
def test_no_balance_edit_and_journal_immutable(engine: Engine, sql: str) -> None:
    with engine.begin() as c:
        club = _club(c)
        _welcome(c, club)
    with pytest.raises(DBAPIError), engine.begin() as c:
        c.execute(text(sql))


def test_idempotency_replay_mismatch_and_atomic_effect(engine: Engine) -> None:
    with engine.begin() as c:
        club = _club(c)
        accts, mint = _welcome(c, club)
    principal = uuid.uuid4()
    av = accts[("purse", "available")]

    def grant(c):  # type: ignore[no-untyped-def]
        return run_idempotent(
            c, principal=principal, operation="grant", key="k1", request={"amt": 10},
            handler=lambda: (post(c, business_key=f"g:{principal}:k1", currency="purse",
                                  source="grant", reason="g", actor="t",
                                  entries=[Entry(mint, -10), Entry(av, 10)]) and (200, {"ok": True})))

    with engine.begin() as c:
        assert grant(c)[2] is False
    with engine.begin() as c:
        assert grant(c)[2] is True
    with engine.begin() as c:
        assert balance(c, av) == 4010
    with pytest.raises(ApiError) as e, engine.begin() as c:
        run_idempotent(c, principal=principal, operation="grant", key="k1", request={"amt": 11},
                       handler=lambda: (200, {}))
    assert e.value.status == 409
    # another principal with same key is independent
    with engine.begin() as c:
        _, _, replayed = run_idempotent(c, principal=uuid.uuid4(), operation="grant", key="k1",
                                        request={"amt": 11}, handler=lambda: (200, {"x": 1}))
        assert replayed is False
