"""Daily login reward (flag daily_reward, default off).

One Coin claim per Indian calendar day (Asia/Kolkata, database clock). The streak grows by one per
consecutive day, resets after a missed day, and cycles after the last step. Coins are minted through the
ledger (source 'daily_reward'); the client never sets an amount. Amounts are a versioned policy and a
NEW FAUCET: the flag stays off until a simulation report is approved (CLAUDE.md rule amendment c).
Purse is never granted here, so it cannot feed the auction economy.
"""
from dataclasses import dataclass
from datetime import date
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources
from app.domains.wallet.ledger import Entry, ensure_club_accounts, post, system_account


@dataclass(frozen=True)
class Policy:
    version: str
    amounts: tuple[int, ...]  # Coins for streak step 1..n, then the cycle repeats


POLICY = Policy(version="daily-v1", amounts=(10, 10, 15, 15, 20, 20, 40))


def _require(conn: Connection) -> None:
    on = conn.execute(text("select coalesce((select enabled from feature_flags where name='daily_reward'), "
                           "false)")).scalar_one()
    if not on:
        raise ApiError(404, Reason.NOT_FOUND, "Not available.")


def _today(conn: Connection) -> tuple[date, int]:
    r = conn.execute(text("select (now() at time zone 'Asia/Kolkata')::date as d, "
                          "ceil(extract(epoch from (date_trunc('day', now() at time zone 'Asia/Kolkata') "
                          "+ interval '1 day') - (now() at time zone 'Asia/Kolkata')))::int as left_s")).one()
    return r.d, int(r.left_s)


def _amount(streak: int) -> int:
    return POLICY.amounts[(streak - 1) % len(POLICY.amounts)]


def _state(conn: Connection, club_id: UUID, today: date) -> tuple[int, bool]:
    """(current streak as of today, claimed today). A gap of more than one day means streak 0."""
    row = conn.execute(text("select last_day, streak from daily_rewards where club_id=:c"),
                       {"c": club_id}).one_or_none()
    if row is None:
        return 0, False
    gap = (today - row.last_day).days
    return (row.streak if gap <= 1 else 0), gap == 0


def status(conn: Connection, club_id: UUID) -> dict[str, Any]:
    _require(conn)
    today, left = _today(conn)
    streak, claimed = _state(conn, club_id, today)
    nxt = streak if claimed else streak + 1
    return {"policy_version": POLICY.version, "available": not claimed, "streak": streak,
            "amount_coins": _amount(nxt), "next_in_seconds": left}


def claim(conn: Connection, club_id: UUID) -> dict[str, Any]:
    _require(conn)
    lock_resources(conn, [("daily", str(club_id))])
    today, left = _today(conn)
    streak, claimed = _state(conn, club_id, today)
    if claimed:
        raise ApiError(409, Reason.ALREADY_CLAIMED, "You already claimed today's reward.",
                       details={"next_in_seconds": left})
    streak += 1
    amount = _amount(streak)
    accts = ensure_club_accounts(conn, club_id)
    mint = system_account(conn, "mint", "coins", "mint")
    post(conn, business_key=f"daily:{club_id}:{today}", currency="coins", source="daily_reward",
         reason="daily reward", actor="system", ref=str(club_id),
         entries=[Entry(mint, -amount), Entry(accts[("coins", "available")], amount)],
         metadata={"streak": streak, "policy": POLICY.version})
    conn.execute(text(
        "insert into daily_rewards (club_id,last_day,streak,policy_version) values (:c,:d,:s,:v) "
        "on conflict (club_id) do update set last_day=excluded.last_day, streak=excluded.streak, "
        "policy_version=excluded.policy_version, updated_at=now()"),
        {"c": club_id, "d": today, "s": streak, "v": POLICY.version})
    return {"amount_coins": amount, "streak": streak, "next_in_seconds": left}
