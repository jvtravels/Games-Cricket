"""Guest inactivity release (founder decision 2027-01-01: warn, then release; flag `guest_release`, default off).

A guest (anonymous sign-in, no email linked) whose last authenticated request is `release_after_days` old loses
the club: the players go back to the free pool and the club row is detached from the account and hidden from
discovery. Nothing is hard-deleted: the club row, its ledger accounts and journal, fixtures, matches, standings and
player histories all stay, so other clubs' records are unchanged. The guest account stays too; signing in again
shows what happened and lets the person start a new club.

Never break a competition or leave escrow inconsistent. The release is skipped (and retried on a later sweep)
while the club has an open listing, a live bid, a live fixture, a season that is running, or is commissioner of a
running league. Things that can be undone cleanly are undone through their own domain code: open trade offers
are cancelled or declined (escrow released through the ledger) and seats in seasons that have not started are
given up. If any escrow is still held afterwards, the whole release rolls back and is skipped.

Logs carry account and club ids and reason codes only (no tokens, emails or amounts)."""
import logging
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, Engine, text

from app.db import lock_resources, run_in_transaction
from app.domains.accounts import privacy
from app.domains.accounts.guest_policy import POLICY, Policy
from app.domains.leagues import service as leagues
from app.domains.market import trades
from app.domains.players.release import release_squad
from app.workers import sweep

__all__ = ["POLICY", "Policy", "guest_notice", "release_due", "release_one", "release_squad", "skip_reasons"]

log = logging.getLogger("boundary.guest_release")

_FLAG = "select coalesce((select enabled from feature_flags where name='guest_release'), false)"

# A running season or a fixture still to be played keeps the club in its competition.
_IN_SEASON = ("exists (select 1 from season_members sm join seasons s on s.id=sm.season_id "
              "where sm.club_id={c} and s.status in ('active','playoffs')) or exists (select 1 from fixtures f "
              "where f.status in ('scheduled','live') and {c} in (f.home_club_id, f.away_club_id))")

# The same conditions as skip_reasons, in SQL, so a blocked club never fills the batch and starves the rest.
_BLOCKED = (
    "exists (select 1 from auctions x where x.seller_club_id=cl.id and x.status in ('open','pending')) or "
    "exists (select 1 from bid_maxima m join auctions x on x.id=m.auction_id where m.bidder_club_id=cl.id "
    "and x.status in ('open','pending')) or "
    "exists (select 1 from reservations r where r.club_id=cl.id and r.status='active') or "
    "exists (select 1 from leagues l join seasons s on s.league_id=l.id where l.commissioner_club_id=cl.id "
    "and s.status in ('recruiting','active','playoffs')) or " + _IN_SEASON.format(c="cl.id"))


class _Skip(Exception):
    def __init__(self, reasons: list[str]) -> None:
        super().__init__(",".join(reasons))
        self.reasons = reasons


def _on(conn: Connection) -> bool:
    return bool(conn.execute(text(_FLAG)).scalar_one())


def skip_reasons(conn: Connection, club_id: UUID) -> list[str]:
    """Why this club cannot be released yet. Open trade offers are not a reason: they are withdrawn."""
    reasons = [b for b in privacy.blockers(conn, club_id) if b != "open_trade"]
    if conn.execute(text("select " + _IN_SEASON.format(c=":c")), {"c": club_id}).scalar_one():
        reasons.append("season_in_progress")
    return reasons


def release_due(engine: Engine, limit: int | None = None) -> int:
    """Worker sweep: release due guest clubs, oldest first, each in its own transaction. Returns releases done."""
    def pick(c: Connection) -> list[UUID]:
        if not _on(c):
            return []
        return [r.id for r in c.execute(text(
            "select a.id from accounts a join clubs cl on cl.account_id=a.id "
            "where a.is_guest and a.status='active' and a.last_seen_at <= now() - make_interval(days => :d) "
            f"and not ({_BLOCKED}) order by a.last_seen_at limit :n"),
            {"d": POLICY.release_after_days, "n": limit or POLICY.batch})]
    n = 0
    for a in run_in_transaction(engine, pick):
        if sweep.item("guest.release", a, lambda a=a: release_one(engine, a)) == "released":  # type: ignore[misc]
            n += 1
    return n


def release_one(engine: Engine, account_id: UUID) -> str:
    """'released' | 'skipped' (retry later) | 'not_due' (active, linked, already released) | 'off'."""
    try:
        return run_in_transaction(engine, lambda c: _release(c, account_id))
    except _Skip as s:  # raised inside the transaction, so anything already done was rolled back
        log.info("guest release skipped account=%s reasons=%s", account_id, ",".join(s.reasons))
        return "skipped"


def _release(c: Connection, account_id: UUID) -> str:
    if not _on(c):
        return "off"
    lock_resources(c, [("account", str(account_id))])
    # Re-checked under the row lock: a request that bumped last_seen_at a moment ago wins, and so does linking.
    row = c.execute(text(
        "select a.last_seen_at, cl.id as club_id from accounts a join clubs cl on cl.account_id=a.id "
        "where a.id=:a and a.is_guest and a.status='active' "
        "and a.last_seen_at <= now() - make_interval(days => :d) for update of a"),
        {"a": account_id, "d": POLICY.release_after_days}).one_or_none()
    if row is None:
        return "not_due"
    club: UUID = row.club_id
    lock_resources(c, [("club", str(club))])
    reasons = skip_reasons(c, club)
    if reasons:
        raise _Skip(reasons)

    seasons = [r.season_id for r in c.execute(text(
        "select sm.season_id from season_members sm join seasons s on s.id=sm.season_id "
        "where sm.club_id=:c and s.status='recruiting' order by sm.season_id"), {"c": club})]
    for sid in seasons:
        leagues.leave(c, club, sid)
    offers = c.execute(text(
        "select id, proposer_club_id from trade_offers where status='open' and "
        ":c in (proposer_club_id, recipient_club_id) order by id"), {"c": club}).all()
    for o in offers:
        if o.proposer_club_id == club:
            trades.cancel(c, club, o.id)
        else:
            trades.decline(c, club, o.id)
    held = c.execute(text("select coalesce(sum(balance),0) from ledger_accounts where club_id=:c and kind='escrow'"),
                     {"c": club}).scalar_one()
    if held or c.execute(text("select 1 from reservations where club_id=:c and status='active' limit 1"),
                         {"c": club}).first():
        raise _Skip(["escrow_held"])

    players = release_squad(c, club)
    c.execute(text("update league_invites set status='declined', responded_at=now() "
                   "where to_club_id=:c and status='pending'"), {"c": club})
    # The display name stays for histories; the unique normalized name is freed so the name can be used again.
    c.execute(text(
        "update clubs set account_id=null, released_account_id=:a, released_at=now(), name_skeleton=null, "
        "name_normalized='released-' || replace(id::text, '-', ''), updated_at=now() where id=:c"),
        {"a": account_id, "c": club})
    c.execute(text("update accounts set status='onboarding', guest_notice_at=null, updated_at=now() where id=:a"),
              {"a": account_id})
    c.execute(text(
        "insert into guest_releases (account_id, club_id, policy_version, last_seen_at, players_released, "
        "trades_closed, seasons_left) values (:a, :c, :v, :s, :p, :t, :l)"),
        {"a": account_id, "c": club, "v": POLICY.version, "s": row.last_seen_at, "p": players,
         "t": len(offers), "l": len(seasons)})
    log.info("guest club released account=%s club=%s players=%d trades=%d seasons=%d policy=%s",
             account_id, club, players, len(offers), len(seasons), POLICY.version)
    return "released"


def _day(t: datetime) -> str:
    return f"{t.day} {t.strftime('%b %Y')}"


def guest_notice(c: Connection, account_id: UUID) -> dict[str, Any] | None:
    """What /v1/me tells a guest: the release date (flag on, back after a long absence, for the current club
    only), or that the club was released (always, until a new club is made). None for everyone else."""
    r = c.execute(text(
        "select a.is_guest, a.last_seen_at, cl.id is not null as has_club, "
        "coalesce(a.guest_notice_at > now() - make_interval(hours => :h) and a.guest_notice_at > cl.created_at, "
        "false) as fresh from accounts a left join clubs cl on cl.account_id=a.id where a.id=:a"),
        {"a": account_id, "h": POLICY.notice_hours}).one_or_none()
    if r is None:
        return None
    if not r.has_club:
        g = c.execute(text(
            "select cl.name, g.released_at from guest_releases g join clubs cl on cl.id=g.club_id "
            "where g.account_id=:a order by g.released_at desc limit 1"), {"a": account_id}).one_or_none()
        if g is None:
            return None
        return {"state": "released", "club_name": g.name, "release_at": None, "released_at": g.released_at,
                "message": (f"Your guest club {g.name} was released on {_day(g.released_at)} after "
                            f"{POLICY.release_after_days} days without a visit. Its players went back to the pool. "
                            "You can start a new club.")}
    if not (r.is_guest and r.fresh and r.last_seen_at is not None and _on(c)):
        return None
    at = c.execute(text("select cast(:s as timestamptz) + make_interval(days => :d)"),
                   {"s": r.last_seen_at, "d": POLICY.release_after_days}).scalar_one()
    name = c.execute(text("select name from clubs where account_id=:a"), {"a": account_id}).scalar_one()
    return {"state": "warning", "club_name": name, "release_at": at, "released_at": None,
            "message": f"Your guest club will be released on {_day(at)} unless you sign in or link an account."}
