"""Rewarded video (flag ads_rewarded, default off).

Flow: the client asks for an offer (amount fixed by the server policy), plays the network's video,
and the network calls the server back with a signed message. Only that verified callback posts to
the ledger, once per offer and once per provider transaction. The client never grants anything.

The policy below is a first proposal and is NOT yet simulated; the flag must stay off until the
economy simulation report for these numbers is approved (CLAUDE.md, rule amendment c).

'scout_trip' (founder decision 2027-01-01): one video per week (weeks start Monday 00:00 UTC, the same week as scouting) unlocks
one extra scouting trip. It grants no Purse or Coins, so the callback posts nothing to the ledger; it only
marks the offer granted, and the scouting service spends it. It also needs the `scouting` flag.
"""
import hashlib
import hmac
from dataclasses import dataclass
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources
from app.domains.wallet.ledger import Entry, ensure_club_accounts, post, system_account


@dataclass(frozen=True)
class CurrencyPolicy:
    amount: int
    per_day: int  # rolling 24 h
    per_cycle: int  # rolling 28 days
    placements: tuple[str, ...]


@dataclass(frozen=True)
class Policy:
    version: str
    purse: CurrencyPolicy
    coins: CurrencyPolicy
    min_gap_seconds: int
    offer_ttl_seconds: int


# Placements are a whitelist. There is deliberately no live-match, toss, lineup-lock or bidding
# placement: an ad is never offered during a live decision.
POLICY = Policy(
    version="ads-v1",
    purse=CurrencyPolicy(amount=25, per_day=3, per_cycle=20, placements=("wallet", "result", "home", "earn")),
    coins=CurrencyPolicy(amount=10, per_day=5, per_cycle=20, placements=("result", "earn")),
    min_gap_seconds=60,
    offer_ttl_seconds=1800,
)


SCOUT_TRIP = CurrencyPolicy(amount=1, per_day=1, per_cycle=4, placements=("scout",))


def _scout_week_used(conn: Connection, club_id: UUID) -> bool:
    return bool(conn.execute(text(
        "select exists (select 1 from ad_offers where club_id=:c and currency='scout_trip' and status='granted' "
        "and granted_at >= (date_trunc('week', now() at time zone 'UTC') at time zone 'UTC'))"),
        {"c": club_id}).scalar_one())


def _scout_checks(conn: Connection, club_id: UUID) -> None:
    if not conn.execute(text("select coalesce((select enabled from feature_flags where name='scouting'), false)")
                        ).scalar_one():
        raise ApiError(404, Reason.NOT_FOUND, "Not available.")
    if _scout_week_used(conn, club_id):
        raise ApiError(409, Reason.RATE_LIMITED, "You have already unlocked this week's extra trip.")


def _cp(currency: str) -> CurrencyPolicy:
    if currency == "scout_trip":
        return SCOUT_TRIP
    if currency not in ("purse", "coins"):
        raise ApiError(422, Reason.INVALID, "Unknown reward currency.")
    return POLICY.purse if currency == "purse" else POLICY.coins


def enabled(conn: Connection) -> bool:
    return bool(conn.execute(text("select coalesce((select enabled from feature_flags "
                                  "where name='ads_rewarded'), false)")).scalar_one())


def require_enabled(conn: Connection) -> None:
    if not enabled(conn):
        raise ApiError(404, Reason.NOT_FOUND, "Not available.")


def _counts(conn: Connection, club_id: UUID, currency: str) -> tuple[int, int]:
    r = conn.execute(text(
        "select count(*) filter (where granted_at > now() - interval '24 hours') d, "
        "count(*) filter (where granted_at > now() - interval '28 days') c "
        "from ad_offers where club_id=:c and currency=:cur and status='granted'"),
        {"c": club_id, "cur": currency}).one()
    return int(r.d), int(r.c)


def _gap_left(conn: Connection, club_id: UUID) -> int:
    v = conn.execute(text(
        "select greatest(0, ceil(:g - extract(epoch from (now() - max(granted_at)))))::int "
        "from ad_offers where club_id=:c and status='granted'"),
        {"g": POLICY.min_gap_seconds, "c": club_id}).scalar_one()
    return int(v or 0)


def status(conn: Connection, club_id: UUID) -> dict[str, Any]:
    require_enabled(conn)
    gap = _gap_left(conn, club_id)
    out: dict[str, Any] = {"policy_version": POLICY.version, "wait_seconds": gap}
    for cur in ("purse", "coins"):
        cp = _cp(cur)
        d, c = _counts(conn, club_id, cur)
        out[cur] = {"amount": cp.amount, "placements": list(cp.placements),
                    "used_today": d, "per_day": cp.per_day, "used_cycle": c, "per_cycle": cp.per_cycle,
                    "available": d < cp.per_day and c < cp.per_cycle}
    return out


def create_offer(conn: Connection, club_id: UUID, currency: str, placement: str) -> dict[str, Any]:
    require_enabled(conn)
    cp = _cp(currency)
    if placement not in cp.placements:
        raise ApiError(422, Reason.INVALID, "Rewards are not offered here.")
    lock_resources(conn, [("ads", str(club_id))])
    conn.execute(text("update ad_offers set status='expired' where club_id=:c and status='issued' "
                      "and expires_at <= now()"), {"c": club_id})
    if currency == "scout_trip":
        _scout_checks(conn, club_id)
    d, c = _counts(conn, club_id, currency)
    if d >= cp.per_day or c >= cp.per_cycle:
        raise ApiError(409, Reason.RATE_LIMITED, "Daily bonus limit reached.")
    gap = _gap_left(conn, club_id)
    if gap > 0:
        raise ApiError(409, Reason.RATE_LIMITED, "Please wait before the next bonus.",
                       details={"wait_seconds": gap}, retryable=True)
    # a new request replaces any older open offer, so a club never holds more than one
    conn.execute(text("update ad_offers set status='expired' where club_id=:c and status='issued'"),
                 {"c": club_id})
    row = conn.execute(text(
        "insert into ad_offers (club_id,currency,amount,placement,policy_version,expires_at) "
        "values (:c,:cur,:a,:p,:v, now() + make_interval(secs => :ttl)) returning id, expires_at"),
        {"c": club_id, "cur": currency, "a": cp.amount, "p": placement, "v": POLICY.version,
         "ttl": POLICY.offer_ttl_seconds}).one()
    return {"offer_id": str(row.id), "currency": currency, "amount": cp.amount,
            "expires_at": row.expires_at.isoformat()}


def sign(secret: str, offer_id: str, provider_txn: str) -> str:
    """Callback signature. The ad network's own scheme (for example its public-key signature) is
    added as a verifier when the network is chosen; this is the provider-neutral default."""
    return hmac.new(secret.encode(), f"{offer_id}.{provider_txn}".encode(), hashlib.sha256).hexdigest()


def verify_callback(*, secret: str, offer_id: UUID, provider_txn: str, signature: str) -> None:
    """Pure check, no database: the endpoint runs it before the shared rate limit so forged callbacks
    cannot use up the limit that real ones need."""
    if not secret:
        raise ApiError(404, Reason.NOT_FOUND, "Not available.")
    if not hmac.compare_digest(sign(secret, str(offer_id), provider_txn), signature):
        raise ApiError(401, Reason.UNAUTHENTICATED, "Bad signature.")


def grant_from_callback(conn: Connection, *, secret: str, offer_id: UUID, provider_txn: str,
                        signature: str) -> dict[str, Any]:
    verify_callback(secret=secret, offer_id=offer_id, provider_txn=provider_txn, signature=signature)
    require_enabled(conn)
    offer = conn.execute(text("select club_id, currency, amount, status, provider_txn, expires_at "
                              "from ad_offers where id=:i"), {"i": offer_id}).one_or_none()
    if offer is None:
        raise ApiError(404, Reason.NOT_FOUND, "Unknown offer.")
    lock_resources(conn, [("ads", str(offer.club_id))])
    offer = conn.execute(text("select club_id, currency, amount, status, provider_txn, "
                              "expires_at <= now() as late from ad_offers where id=:i"),
                         {"i": offer_id}).one()
    if offer.status == "granted":
        if offer.provider_txn == provider_txn:  # same callback delivered again: no second grant
            return {"granted": False, "replayed": True}
        raise ApiError(409, Reason.INVALID, "Offer already used.")
    if offer.status != "issued" or offer.late:
        raise ApiError(410, Reason.INVALID, "Offer expired.")
    cp = _cp(offer.currency)
    if offer.currency == "scout_trip":
        _scout_checks(conn, offer.club_id)
    d, c = _counts(conn, offer.club_id, offer.currency)
    if d >= cp.per_day or c >= cp.per_cycle:
        raise ApiError(409, Reason.RATE_LIMITED, "Daily bonus limit reached.")
    if conn.execute(text("select 1 from ad_offers where provider_txn=:t"), {"t": provider_txn}).first():
        raise ApiError(409, Reason.INVALID, "Transaction already used.")
    if offer.currency == "scout_trip":  # unlocks a trip; no currency, so nothing to post
        conn.execute(text("update ad_offers set status='granted', granted_at=now(), provider_txn=:t where id=:i"),
                     {"t": provider_txn, "i": offer_id})
        return {"granted": True, "replayed": False, "currency": offer.currency, "amount": offer.amount}
    accts = ensure_club_accounts(conn, offer.club_id)
    mint = system_account(conn, "ad_reward_mint", offer.currency, "mint")
    tx, _ = post(conn, business_key=f"ad_reward:{offer_id}", currency=offer.currency,
                 source="ad_reward", reason=POLICY.version, actor="system", ref=str(offer_id),
                 entries=[Entry(mint, -offer.amount),
                          Entry(accts[(offer.currency, "available")], offer.amount)])
    conn.execute(text("update ad_offers set status='granted', granted_at=now(), provider_txn=:t, "
                      "journal_tx_id=:j where id=:i"), {"t": provider_txn, "j": tx, "i": offer_id})
    return {"granted": True, "replayed": False, "currency": offer.currency, "amount": offer.amount}
