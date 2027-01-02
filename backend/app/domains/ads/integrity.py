"""Invalid ad traffic prevention (policy adint-v1). Works on top of the rewarded video policy in rewards.py.

What it stops: fresh farm accounts watching videos for Coins, scripted callbacks that arrive before any real video
could finish, one network (a script or a phone farm) feeding many clubs, runaway minting if something slips past,
test ads paying real rewards, and staff earning from our own live ads.

Signals are kept small and private: the network is stored only as a keyed hash of the full IPv4 address or the
IPv6 /64 (never the address, never logged), dropped after 30 days; risk events are kept 90 days. Shared mobile
networks (carrier NAT) put many honest players behind one address, so the network limit is generous and only
refuses new clubs on that network for the rest of the day; it never takes anything back.

The numbers are a first proposal, like ads-v1: the ads flag stays off until the economy simulation is approved."""
import hashlib
import hmac
import ipaddress
import logging
from dataclasses import dataclass
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, Engine, text

from app.config import settings

log = logging.getLogger("boundary.ads")


@dataclass(frozen=True)
class IntegrityPolicy:
    version: str = "adint-v1"
    adult_only: bool = True  # consent-v1: no rewarded videos for players who have not confirmed 18+
    min_account_age_hours: int = 24
    min_played_matches: int = 1
    min_watch_seconds: int = 10  # a rewarded video is 15-30 s; the network calls back only after it ends
    network_max_clubs_24h: int = 8  # other clubs already paid from the same network in 24 h
    network_max_grants_24h: int = 40
    ceiling_purse_24h: int = 50_000  # platform-wide circuit breakers per rolling 24 h
    ceiling_coins_24h: int = 20_000
    net_hash_keep_days: int = 30
    risk_keep_days: int = 90  # the table trigger also enforces 90


POLICY = IntegrityPolicy()

MESSAGES = {
    "new_account": "Bonus videos unlock a day after you join.",
    "play_a_match": "Play your first match to unlock bonus videos.",
    "blocked": "Bonus videos are not available on this account. Contact support if you think this is a mistake.",
    "staff_live": "Staff accounts cannot earn from live ads.",
    "adult_only": "Bonus videos are for players aged 18 or over. If you are, confirm it in Settings, Privacy and ads.",
}


def mode() -> str:
    """'live' only in production with live ads configured. Everything else is test: test ad units, test offers."""
    return "live" if settings.environment == "production" and settings.ads_mode == "live" else "test"


def test_ads_refused() -> bool:
    """In production, test ads never pay: offers are refused until live ads are configured."""
    return settings.environment == "production" and mode() == "test"


def network_key(forwarded_for: str | None, peer: str | None, trusted_hops: int) -> str | None:
    """The client's network. With `trusted_hops` proxies in front of us (Render adds one), the client address is the
    entry that many places from the right of X-Forwarded-For; entries further left can be forged by the client.
    IPv4 is kept whole (carrier NAT makes a /24 far too wide); IPv6 is grouped by /64, one home or phone."""
    candidate = None
    if forwarded_for and trusted_hops > 0:
        parts = [p.strip() for p in forwarded_for.split(",") if p.strip()]
        if len(parts) >= trusted_hops:
            candidate = parts[-trusted_hops]
    for raw in (candidate, peer):
        if not raw:
            continue
        try:
            ip = ipaddress.ip_address(raw)
        except ValueError:
            continue
        if ip.version == 6:
            return str(ipaddress.ip_network(f"{ip}/64", strict=False).network_address) + "/64"
        return str(ip)
    return None


def hash_network(key: str | None) -> str | None:
    if key is None:
        return None
    salt = (settings.ads_callback_secret or "boundary-ad-network").encode()
    return hmac.new(salt, key.encode(), hashlib.sha256).hexdigest()[:32]


def _account(conn: Connection, club_id: UUID) -> Any:
    return conn.execute(text(
        "select a.id, a.ads_blocked, a.adult_confirmed_at is not null as adult, a.created_at <= now() - make_interval(hours => :h) as old_enough, "
        "exists (select 1 from staff_members s where s.account_id = a.id) as staff "
        "from clubs c join accounts a on a.id = c.account_id where c.id = :c"),
        {"c": club_id, "h": POLICY.min_account_age_hours}).one()


def _played(conn: Connection, club_id: UUID) -> int:
    return int(conn.execute(text(
        "select count(*) from (select 1 from matches m join fixture_clubs f on f.fixture_id = m.fixture_id "
        "where f.club_id = :c and m.outcome <> 'no_contest' limit :n) x"),
        {"c": club_id, "n": max(POLICY.min_played_matches, 1)}).scalar_one())


def eligibility(conn: Connection, club_id: UUID) -> tuple[str | None, UUID]:
    """(reason the club cannot earn from videos, or None; the owner's account id)."""
    a = _account(conn, club_id)
    if a.ads_blocked:
        return "blocked", a.id
    if a.staff and mode() == "live":
        return "staff_live", a.id
    if POLICY.adult_only and not a.adult:
        return "adult_only", a.id
    if not a.old_enough:
        return "new_account", a.id
    if _played(conn, club_id) < POLICY.min_played_matches:
        return "play_a_match", a.id
    return None, a.id


def is_blocked(conn: Connection, club_id: UUID) -> bool:
    return bool(conn.execute(text("select a.ads_blocked from clubs c join accounts a on a.id = c.account_id "
                                  "where c.id = :c"), {"c": club_id}).scalar_one())


def _ceiling(currency: str) -> int | None:
    return {"purse": POLICY.ceiling_purse_24h, "coins": POLICY.ceiling_coins_24h}.get(currency)


def granted_24h(conn: Connection, currency: str) -> int:
    return int(conn.execute(text(
        "select coalesce(sum(amount), 0) from ad_offers where status = 'granted' and currency = :cur "
        "and granted_at > now() - interval '24 hours'"), {"cur": currency}).scalar_one())


def ceiling_reached(conn: Connection, currency: str, adding: int = 0) -> bool:
    cap = _ceiling(currency)
    return cap is not None and granted_24h(conn, currency) + adding > cap


def network_busy(conn: Connection, net_hash: str | None, club_id: UUID) -> bool:
    if net_hash is None:
        return False
    r = conn.execute(text(
        "select count(distinct club_id) filter (where club_id <> :c) as clubs, count(*) as grants "
        "from ad_offers where net_hash = :h and status = 'granted' and granted_at > now() - interval '24 hours'"),
        {"h": net_hash, "c": club_id}).one()
    return int(r.clubs) >= POLICY.network_max_clubs_24h or int(r.grants) >= POLICY.network_max_grants_24h


def risk(kind: str, *, club_id: UUID | None = None, account_id: UUID | None = None, offer_id: UUID | None = None,
         net_hash: str | None = None, detail: str | None = None) -> dict[str, Any]:
    return {"kind": kind, "club_id": club_id, "account_id": account_id, "offer_id": offer_id,
            "net_hash": net_hash, "detail": detail, "policy_version": POLICY.version}


def record(engine: Engine, events: list[dict[str, Any]]) -> None:
    """Write risk events in their own short transaction, so they survive when the request itself is refused and
    rolled back. Best effort: a failure here is logged by type only and never fails the player's request."""
    if not events:
        return
    try:
        with engine.begin() as c:
            c.execute(text(
                "insert into ad_risk_events (kind, club_id, account_id, offer_id, net_hash, detail, policy_version) "
                "values (:kind, :club_id, :account_id, :offer_id, :net_hash, :detail, :policy_version)"), events)
    except Exception as e:  # noqa: BLE001 - logging must not break the request
        log.warning("ad risk events not recorded", extra={"error": type(e).__name__, "count": len(events)})


def retention(engine: Engine) -> dict[str, int]:
    """Worker sweep: forget networks after 30 days and risk events after 90."""
    with engine.begin() as c:
        cleared = c.execute(text(
            "update ad_offers set net_hash = null where net_hash is not null "
            "and created_at < now() - make_interval(days => :d)"), {"d": POLICY.net_hash_keep_days}).rowcount
        deleted = c.execute(text(
            "delete from ad_risk_events where at < now() - make_interval(days => :d)"),
            {"d": max(POLICY.risk_keep_days, 90)}).rowcount
    return {"networks_cleared": int(cleared), "events_deleted": int(deleted)}


# ---- staff console ---------------------------------------------------------------------------------------------

def _short(h: str | None) -> str | None:
    return h[:8] if h else None


def staff_overview(conn: Connection, staff: UUID) -> dict[str, Any]:
    """Totals against the ceilings, risk counts, busiest networks (short hash only) and clubs, and recent events.
    No address, email or balance. The read is audited."""
    conn.execute(text("insert into staff_audit (account_id, action) values (:a, 'ads overview')"), {"a": staff})
    totals = [{"currency": cur, "granted_24h": granted_24h(conn, cur), "ceiling_24h": _ceiling(cur)}
              for cur in ("purse", "coins")]
    risk_24h = [{"kind": r.kind, "count": int(r.n)} for r in conn.execute(text(
        "select kind, count(*) n from ad_risk_events where at > now() - interval '24 hours' "
        "group by kind order by n desc, kind"))]
    networks = [{"network": _short(r.net_hash), "clubs": int(r.clubs), "grants": int(r.grants)}
                for r in conn.execute(text(
                    "select net_hash, count(distinct club_id) clubs, count(*) grants from ad_offers "
                    "where status = 'granted' and net_hash is not null and granted_at > now() - interval '24 hours' "
                    "group by net_hash order by clubs desc, grants desc limit 10"))]
    clubs = [{"club_id": str(r.club_id), "name": r.name, "account_id": str(r.account_id),
              "ads_blocked": r.ads_blocked, "grants_7d": int(r.grants), "risk_7d": int(r.risks)}
             for r in conn.execute(text(
                 "select o.club_id, c.name, a.id account_id, a.ads_blocked, count(*) grants, "
                 "(select count(*) from ad_risk_events e where e.club_id = o.club_id "
                 "  and e.at > now() - interval '7 days') risks "
                 "from ad_offers o join clubs c on c.id = o.club_id join accounts a on a.id = c.account_id "
                 "where o.status = 'granted' and o.granted_at > now() - interval '7 days' "
                 "group by o.club_id, c.name, a.id, a.ads_blocked order by grants desc limit 10"))]
    recent = [{"kind": r.kind, "club_id": str(r.club_id) if r.club_id else None,
               "account_id": str(r.account_id) if r.account_id else None, "network": _short(r.net_hash),
               "detail": r.detail, "at": r.at.isoformat()}
              for r in conn.execute(text(
                  "select kind, club_id, account_id, net_hash, detail, at from ad_risk_events "
                  "order by at desc, id desc limit 50"))]
    return {"integrity_version": POLICY.version, "mode": mode(), "totals": totals, "risk_24h": risk_24h,
            "networks": networks, "clubs": clubs, "recent": recent}
