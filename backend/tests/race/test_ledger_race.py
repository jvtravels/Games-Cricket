"""Contention: concurrent reservations from one wallet never overspend."""
import uuid
from concurrent.futures import ThreadPoolExecutor

from sqlalchemy import Engine, text

from app.core.errors import ApiError
from app.db import run_in_transaction
from app.domains.wallet.ledger import Entry, balance, ensure_club_accounts, post, system_account


def test_concurrent_reserves_never_overspend(engine: Engine) -> None:
    with engine.begin() as c:
        acc = c.execute(text("insert into accounts (auth_subject) values (:s) returning id"),
                        {"s": uuid.uuid4().hex}).scalar_one()
        n = f"race-{uuid.uuid4().int % 10**12:012d}"
        club = c.execute(text("insert into clubs (account_id,name,name_normalized,city) "
                              "values (:a,:n,:n,'Pune') returning id"), {"a": acc, "n": n}).scalar_one()
        accts = ensure_club_accounts(c, club)
        mint = system_account(c, "mint", "purse", "mint")
        post(c, business_key=f"w:{club}", currency="purse", source="w", reason="w", actor="t",
             entries=[Entry(mint, -1000), Entry(accts[("purse", "available")], 1000)])
    av, esc = accts[("purse", "available")], accts[("purse", "escrow")]

    def reserve(i: int) -> bool:
        def work(c):  # type: ignore[no-untyped-def]
            post(c, business_key=f"res:{club}:{i}", currency="purse", source="bid", reason="r",
                 actor="t", entries=[Entry(av, -300), Entry(esc, 300)])
        try:
            run_in_transaction(engine, work)
            return True
        except ApiError:
            return False

    with ThreadPoolExecutor(12) as ex:
        results = list(ex.map(reserve, range(12)))
    assert sum(results) == 3  # 1000 // 300
    with engine.begin() as c:
        assert balance(c, av) == 100 and balance(c, esc) == 900
