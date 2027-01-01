"""Cycle purse grant (flag purse_grant, default off).

A club may claim one grant per 28-day cycle, counted from the club's creation on the DATABASE clock.
Only the current cycle can be claimed: missed cycles never stack. The grant is minted through the
ledger (source 'purse_grant'); the client never sets an amount.

Amounts are versioned policies (CLAUDE.md rule amendment c). grant-v1 (100 L) failed the affordability gate at early
launch (0.628 with 90% of seasons hosted). grant-v2 (250 L, 2027-01-01) is the smallest amount in the no-ads sweep
(`python -m dev.economy_sim --tune`) that passes every gate at worst seed: early launch, hosts at scale, no hosts, and
collusion rings with the receive cap (docs/economy-sim-report.md "Grant tuning"). Founder decision 2027-01-01: on in
staging only. Each claim stores the policy version it was paid under.
"""
from dataclasses import dataclass
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources
from app.domains.wallet.ledger import Entry, ensure_club_accounts, post, system_account


@dataclass(frozen=True)
class Policy:
    version: str
    amount_lakh: int
    cycle_days: int


POLICIES: dict[str, Policy] = {
    "grant-v1": Policy(version="grant-v1", amount_lakh=100, cycle_days=28),
    "grant-v2": Policy(version="grant-v2", amount_lakh=250, cycle_days=28),
}
POLICY = POLICIES["grant-v2"]


def enabled(conn: Connection) -> bool:
    return bool(conn.execute(text("select coalesce((select enabled from feature_flags "
                                  "where name='purse_grant'), false)")).scalar_one())


def _require(conn: Connection) -> None:
    if not enabled(conn):
        raise ApiError(404, Reason.NOT_FOUND, "Not available.")


def _cycle(conn: Connection, club_id: UUID) -> tuple[int, int]:
    """(current cycle number, seconds until the next cycle), both on the database clock."""
    r = conn.execute(text(
        "select floor(extract(epoch from now() - created_at) / (:d * 86400))::int as n, "
        "ceil((:d * 86400) - mod(extract(epoch from now() - created_at)::numeric, :d * 86400))::int as left_s "
        "from clubs where id=:c"), {"d": POLICY.cycle_days, "c": club_id}).one()
    return int(r.n), int(r.left_s)


def status(conn: Connection, club_id: UUID) -> dict[str, Any]:
    _require(conn)
    n, left = _cycle(conn, club_id)
    done = conn.execute(text("select 1 from purse_grants where club_id=:c and cycle_no=:n"),
                        {"c": club_id, "n": n}).first() is not None
    return {"policy_version": POLICY.version, "amount_lakh": POLICY.amount_lakh, "available": not done,
            "next_cycle_in_seconds": left}


def claim(conn: Connection, club_id: UUID) -> dict[str, Any]:
    _require(conn)
    lock_resources(conn, [("grant", str(club_id))])
    n, left = _cycle(conn, club_id)
    if conn.execute(text("select 1 from purse_grants where club_id=:c and cycle_no=:n"),
                    {"c": club_id, "n": n}).first() is not None:
        raise ApiError(409, Reason.ALREADY_CLAIMED, "You already claimed this cycle's grant.",
                       details={"next_cycle_in_seconds": left})
    accts = ensure_club_accounts(conn, club_id)
    mint = system_account(conn, "mint", "purse", "mint")
    tx, _ = post(conn, business_key=f"purse_grant:{club_id}:{n}", currency="purse", source="purse_grant",
                 reason="cycle grant", actor="system", ref=str(club_id),
                 entries=[Entry(mint, -POLICY.amount_lakh), Entry(accts[("purse", "available")], POLICY.amount_lakh)],
                 metadata={"cycle": n, "policy": POLICY.version})
    conn.execute(text("insert into purse_grants (club_id,cycle_no,amount_lakh,policy_version,journal_tx_id) "
                      "values (:c,:n,:a,:v,:t)"),
                 {"c": club_id, "n": n, "a": POLICY.amount_lakh, "v": POLICY.version, "t": tx})
    return {"amount_lakh": POLICY.amount_lakh, "cycle": n, "next_cycle_in_seconds": left}
