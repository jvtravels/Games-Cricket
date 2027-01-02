"""Double-entry ledger service. All balance movement goes through post()."""
import json
from dataclasses import dataclass
from uuid import UUID

from sqlalchemy import Connection, text
from sqlalchemy.exc import IntegrityError

from app.core.errors import ApiError, Reason
from app.db import lock_resources

Currency = str  # 'purse' | 'coins'

# Postgres' generated name for "check (club_id is null or balance >= 0)" on ledger_accounts (migration 0001).
# tests/integration/test_ledger.py pins it, so a renamed constraint fails CI instead of turning into a 500.
NON_NEGATIVE_CHECK = "ledger_accounts_check3"


class LedgerKeyConflict(RuntimeError):
    """A business_key was reused for a different movement. A server bug, never a client error: the
    transaction rolls back rather than reporting the earlier, different posting as success."""


@dataclass(frozen=True)
class Entry:
    account_id: UUID
    delta: int


def ensure_club_accounts(conn: Connection, club_id: UUID) -> dict[tuple[str, str], UUID]:
    """Create available+escrow accounts for both currencies (idempotent)."""
    out: dict[tuple[str, str], UUID] = {}
    for cur in ("purse", "coins"):
        for kind in ("available", "escrow"):
            conn.execute(
                text(
                    "insert into ledger_accounts (club_id, currency, kind) values (:c,:cur,:k) "
                    "on conflict (club_id, currency, kind) where club_id is not null do nothing"
                ),
                {"c": club_id, "cur": cur, "k": kind},
            )
            out[(cur, kind)] = conn.execute(
                text("select id from ledger_accounts where club_id=:c and currency=:cur and kind=:k"),
                {"c": club_id, "cur": cur, "k": kind},
            ).scalar_one()
    return out


def system_account(conn: Connection, key: str, currency: Currency, kind: str) -> UUID:
    conn.execute(
        text(
            "insert into ledger_accounts (system_key, currency, kind) values (:k,:cur,:kind) "
            "on conflict (system_key, currency) where system_key is not null do nothing"
        ),
        {"k": key, "cur": currency, "kind": kind},
    )
    acct: UUID = conn.execute(
        text("select id from ledger_accounts where system_key=:k and currency=:cur"),
        {"k": key, "cur": currency},
    ).scalar_one()
    return acct


def post(
    conn: Connection,
    *,
    business_key: str,
    currency: Currency,
    entries: list[Entry],
    source: str,
    reason: str,
    actor: str,
    ref: str | None = None,
    metadata: dict[str, object] | None = None,
) -> tuple[UUID, bool]:
    """Post one balanced transaction. Returns (tx_id, created). Same business_key is a no-op.

    Lock order: advisory locks on all touched accounts (sorted), so concurrent posts serialise.
    """
    if sum(e.delta for e in entries) != 0 or len(entries) < 2:
        raise ApiError(422, Reason.INVALID, "Unbalanced ledger transaction.")
    lock_resources(conn, [("ledger", str(e.account_id)) for e in entries])
    existing = conn.execute(
        text("select id from journal_tx where business_key=:b"), {"b": business_key}
    ).scalar_one_or_none()
    if existing is not None:
        _require_same(conn, existing, currency, entries, business_key)
        return existing, False
    tx_id = conn.execute(
        text(
            "insert into journal_tx (business_key,currency,source,ref,reason,actor,metadata) "
            "values (:b,:cur,:s,:r,:why,:a,cast(:m as jsonb)) returning id"
        ),
        {"b": business_key, "cur": currency, "s": source, "r": ref, "why": reason, "a": actor,
         "m": json.dumps(metadata or {})},
    ).scalar_one()
    try:
        with conn.begin_nested():
            for e in entries:
                conn.execute(
                    text("insert into journal_entries (tx_id,account_id,currency,delta) "
                         "values (:t,:a,:c,:d)"),
                    {"t": tx_id, "a": e.account_id, "c": currency, "d": e.delta},
                )
    except IntegrityError as exc:
        diag = getattr(getattr(exc, "orig", None), "diag", None)
        if getattr(diag, "constraint_name", None) == NON_NEGATIVE_CHECK:
            raise ApiError(409, Reason.INSUFFICIENT_FUNDS, "Insufficient available balance.") from exc
        raise
    return tx_id, True


def _require_same(conn: Connection, tx_id: UUID, currency: Currency, entries: list[Entry],
                  business_key: str) -> None:
    """A replay must describe the same movement: currency and the multiset of (account, delta)."""
    rows = conn.execute(text("select account_id, currency, delta from journal_entries where tx_id=:t"),
                        {"t": tx_id}).all()
    stored = sorted((str(r.account_id), r.currency, int(r.delta)) for r in rows)
    wanted = sorted((str(e.account_id), currency, e.delta) for e in entries)
    if stored != wanted:
        # the key names the business event (no amounts, balances or tokens)
        raise LedgerKeyConflict(f"ledger business_key reused with different entries: {business_key}")


def balance(conn: Connection, account_id: UUID) -> int:
    return int(conn.execute(text("select balance from ledger_accounts where id=:a"),
                            {"a": account_id}).scalar_one())
