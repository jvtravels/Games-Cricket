"""Double-entry ledger service. All balance movement goes through post()."""
import json
from dataclasses import dataclass
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources

Currency = str  # 'purse' | 'coins'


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
    except Exception as exc:
        if "ledger_accounts_check" in str(exc) or "balance" in str(exc):
            raise ApiError(409, Reason.INSUFFICIENT_FUNDS, "Insufficient available balance.") from exc
        raise
    return tx_id, True


def balance(conn: Connection, account_id: UUID) -> int:
    return int(conn.execute(text("select balance from ledger_accounts where id=:a"),
                            {"a": account_id}).scalar_one())
