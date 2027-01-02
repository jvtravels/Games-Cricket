"""Peer auctions: listing, proxy bidding with explicit escrow, cancel, reads.

Lock protocol (contract section 5): discover the affected resource set, take typed advisory locks
in one sorted call, re-read, and if the set changed roll back and retry. Ledger account locks are
taken up front in a second sorted call and never in the middle of a posting sequence.
Settlement (expiry, transfer, fee, refunds) is a separate slice."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.core.money import min_increment
from app.db import lock_resources
from app.domains.players.specialisations import with_specialisations
from app.domains.players.starter import MAX_ROSTER, roster_legal_without
from app.domains.squad import overseas
from app.domains.wallet.ledger import Entry, balance, ensure_club_accounts, post
from app.workers.queue import enqueue, outbox_add

DURATIONS_H = (2, 12, 24)
EXTEND_WINDOW_S = 30


class LockSetChanged(Exception):
    """Leader changed between discovery and lock; roll back and retry with the full set."""


def _min_next(reserve: int, price: int, bid_count: int) -> int:
    return reserve if bid_count == 0 else price + min_increment(price)


PAIR_WEEKLY_CAP_LAKH = 1500  # purse that may move between two clubs in 7 days (auctions + trade top-ups)


def pair_flow(conn: Connection, a: UUID, b: UUID) -> int:
    """Purse moved between two clubs in the last 7 days, in either direction. Limits collusion:
    two friends cannot pass unlimited purse to each other through sales that look like deals."""
    sold = conn.execute(text(
        "select coalesce(sum(current_price_lakh),0) from auctions where status='sold' and kind='peer' "
        "and updated_at > now() - interval '7 days' and ((seller_club_id=:a and leading_club_id=:b) "
        "or (seller_club_id=:b and leading_club_id=:a))"), {"a": a, "b": b}).scalar_one()
    topups = conn.execute(text(
        "select coalesce(sum(topup_lakh),0) from trade_offers where status='accepted' and "
        "closed_at > now() - interval '7 days' and ((proposer_club_id=:a and recipient_club_id=:b) "
        "or (proposer_club_id=:b and recipient_club_id=:a))"), {"a": a, "b": b}).scalar_one()
    return int(sold) + int(topups)


def over_pair_cap(conn: Connection, a: UUID, b: UUID, price: int) -> bool:
    """True when this sale would push the pair past the weekly limit. The first deal between two
    clubs is never blocked, so a single big sale stays possible; only repeated flow is limited."""
    flow = pair_flow(conn, a, b)
    return flow > 0 and flow + price > PAIR_WEEKLY_CAP_LAKH


def require_not_live(conn: Connection, *clubs: UUID) -> None:
    """Players cannot be sold or traded while their club is in a live match (ADR 0004)."""
    if conn.execute(text("select 1 from fixture_clubs where club_id = any(:c) and live limit 1"),
                    {"c": list(clubs)}).first():
        raise ApiError(409, Reason.MATCH_LOCKED, "Your squad is locked while a match is live. Try again after it ends.")


def create_listing(conn: Connection, club_id: UUID, player_id: UUID, reserve: int,
                   hours: int, buy_now: int | None = None) -> dict[str, Any]:
    if hours not in DURATIONS_H:
        raise ApiError(422, Reason.INVALID, "Duration must be 2, 12 or 24 hours.")
    if not 10 <= reserve <= 10000:
        raise ApiError(422, Reason.INVALID, "Starting price is outside the allowed range shown on the form.")
    if buy_now is not None and not reserve < buy_now <= 20000:
        raise ApiError(422, Reason.INVALID, "Buy Now must be above the starting price and within the limit shown on the form.")
    lock_resources(conn, [("club", str(club_id)), ("player", str(player_id))])
    require_not_live(conn, club_id)
    p = conn.execute(text(
        "select id, nontradable, (starter_lock_until is not null and starter_lock_until > now()) "
        "as starter_locked from players where id=:p and club_id=:c and status='owned'"),
        {"p": player_id, "c": club_id}).one_or_none()
    if p is None:
        raise ApiError(404, Reason.NOT_FOUND, "Player not found in your squad.")
    if p.nontradable or p.starter_locked:
        raise ApiError(409, Reason.STARTER_LOCK, "This player cannot be sold yet.")
    if conn.execute(text("select 1 from auctions where player_id=:p and status in ('open','pending')"),
                    {"p": player_id}).first():
        raise ApiError(409, Reason.ALREADY_LISTED, "This player is already listed.")
    if conn.execute(text("select 1 from trade_items where player_id=:p and open"),
                    {"p": player_id}).first():
        raise ApiError(409, Reason.ALREADY_LISTED, "This player is in an open trade offer.")
    live = {str(r.player_id) for r in conn.execute(text(
        "select player_id from auctions where seller_club_id=:c and status in ('open','pending')"),
        {"c": club_id})}
    if not roster_legal_without(conn, club_id, live | {str(player_id)}):
        raise ApiError(409, Reason.ROSTER_INVALID,
                       "Selling this player would leave your squad too small or unbalanced.")
    row = conn.execute(text(
        "insert into auctions (player_id, seller_club_id, kind, reserve_lakh, buy_now_lakh, "
        "current_price_lakh, original_end_at, end_at) values (:p,:c,'peer',:r,:bn,:r, "
        "now() + make_interval(hours => :h), now() + make_interval(hours => :h)) returning id"),
        {"p": player_id, "c": club_id, "r": reserve, "h": hours, "bn": buy_now}).one()
    enqueue(conn, kind="auction.settle", dedupe_key=f"settle:{row.id}:0", ref=str(row.id),
            run_in_seconds=hours * 3600)
    return {"id": row.id}


def cancel_listing(conn: Connection, club_id: UUID, auction_id: UUID) -> None:
    a = conn.execute(text("select player_id, seller_club_id from auctions where id=:a"),
                     {"a": auction_id}).one_or_none()
    if a is None or a.seller_club_id != club_id:
        raise ApiError(404, Reason.NOT_FOUND, "Listing not found.")
    lock_resources(conn, [("auction", str(auction_id))])
    lock_resources(conn, [("player", str(a.player_id)), ("club", str(club_id))])
    cur = conn.execute(text("select status, bid_count from auctions where id=:a for update"),
                       {"a": auction_id}).one()
    if cur.status != "open":
        raise ApiError(409, Reason.AUCTION_CLOSED, "This listing is no longer open.")
    if cur.bid_count > 0:
        raise ApiError(409, Reason.BIDS_EXIST, "A listing cannot be cancelled once it has a bid.")
    conn.execute(text("update auctions set status='cancelled', revision=revision+1, "
                      "updated_at=now() where id=:a"), {"a": auction_id})
    notify(conn, followers(conn, auction_id), "auction.withdrawn", auction_id)  # only watchers: no bids exist


def followers(conn: Connection, auction_id: UUID, *, exclude: set[UUID] | None = None) -> list[UUID]:
    """Clubs that bid on or watch an auction (never the seller), sorted so notices go out in a stable order."""
    rows = conn.execute(text(
        "select bidder_club_id as c from bid_maxima where auction_id=:a union "
        "select club_id from auction_watches where auction_id=:a"), {"a": auction_id}).all()
    seller = conn.execute(text("select seller_club_id from auctions where id=:a"),
                          {"a": auction_id}).scalar_one_or_none()
    skip = (exclude or set()) | ({seller} if seller else set())
    return sorted((r.c for r in rows if r.c not in skip), key=str)


def notify(conn: Connection, clubs: list[UUID], kind: str, auction_id: UUID, **extra: Any) -> None:
    for c in clubs:
        outbox_add(conn, topic=f"club:{c}", kind=kind, resource_id=str(auction_id),
                   payload={"auction_id": str(auction_id), **extra})


def _escrow(conn: Connection, club_id: UUID, amount: int, *, key: str, reason: str,
            release: bool) -> None:
    accts = ensure_club_accounts(conn, club_id)
    avail, esc = accts[("purse", "available")], accts[("purse", "escrow")]
    entries = ([Entry(esc, -amount), Entry(avail, amount)] if release
               else [Entry(avail, -amount), Entry(esc, amount)])
    post(conn, business_key=key, currency="purse", entries=entries, source="auction",
         reason=reason, actor=f"club:{club_id}")


def place_bid(conn: Connection, club_id: UUID, auction_id: UUID, max_lakh: int,
              price_override: int | None = None) -> dict[str, Any]:
    # The auction lock goes first and alone: every leader change needs it, so the leader read
    # below is stable for the rest of the transaction. Convention for every auction writer
    # (bid, cancel, settle): auction lock first and alone, then the rest in one sorted call.
    lock_resources(conn, [("auction", str(auction_id))])
    a0 = conn.execute(text("select player_id, seller_club_id, leading_club_id from auctions "
                           "where id=:a"), {"a": auction_id}).one_or_none()
    if a0 is None:
        raise ApiError(404, Reason.NOT_FOUND, "Auction not found.")
    prior = a0.leading_club_id
    keys = [("auction", str(auction_id)), ("player", str(a0.player_id)), ("club", str(club_id))]
    keys += [("club", str(c)) for c in (a0.seller_club_id, prior) if c is not None]
    lock_resources(conn, keys)
    mine_accts = ensure_club_accounts(conn, club_id)
    ledger_keys = [("ledger", str(v)) for v in mine_accts.values()]
    if prior is not None and prior != club_id:
        ledger_keys += [("ledger", str(v)) for v in ensure_club_accounts(conn, prior).values()]
    lock_resources(conn, ledger_keys)

    a = conn.execute(text(
        "select *, (now() >= end_at) as ended, extract(epoch from (end_at - now())) as secs_left "
        "from auctions where id=:a for update"), {"a": auction_id}).mappings().one()
    if a["leading_club_id"] != prior:
        raise LockSetChanged
    if a["status"] != "open" or a["ended"]:
        raise ApiError(409, Reason.AUCTION_CLOSED, "This auction has closed.")
    if a["seller_club_id"] == club_id:
        raise ApiError(403, Reason.FORBIDDEN, "You cannot bid on your own listing.")
    if a["seller_club_id"] is not None and over_pair_cap(conn, club_id, a["seller_club_id"], _min_next(
            a["reserve_lakh"], a["current_price_lakh"], a["bid_count"])):
        raise ApiError(409, Reason.TRADE_CAP, "Weekly purse limit with this club reached.")

    mine = conn.execute(text("select max_lakh from bid_maxima where auction_id=:a and "
                             "bidder_club_id=:c"), {"a": auction_id, "c": club_id}).one_or_none()
    if mine is not None and max_lakh <= mine.max_lakh:
        raise ApiError(422, Reason.BID_TOO_LOW, "Your maximum can only go up.",
                       details={"current_max_lakh": mine.max_lakh})
    is_leader = prior == club_id
    need = _min_next(a["reserve_lakh"], a["current_price_lakh"], a["bid_count"])
    if not is_leader and max_lakh < need:
        raise ApiError(422, Reason.BID_TOO_LOW, "Bid is below the minimum.",
                       details={"min_next_bid_lakh": need})
    held = mine.max_lakh if is_leader and mine is not None else 0
    if max_lakh > balance(conn, mine_accts[("purse", "available")]) + held:
        raise ApiError(409, Reason.INSUFFICIENT_FUNDS, "Not enough purse available.")

    # Would this bid take the lead? Compare against the best other maximum.
    best_other = conn.execute(text(
        "select max_lakh, seq from bid_maxima where auction_id=:a and bidder_club_id<>:c "
        "order by max_lakh desc, seq asc limit 1"), {"a": auction_id, "c": club_id}).one_or_none()
    takes_lead = is_leader or best_other is None or max_lakh > best_other.max_lakh
    if takes_lead and not is_leader:
        owned = conn.execute(text("select count(*) from players where club_id=:c and "
                                  "status='owned'"), {"c": club_id}).scalar_one()
        reserved = conn.execute(text("select count(*) from reservations where club_id=:c and "
                                     "status='active' and auction_id<>:a"),
                                {"c": club_id, "a": auction_id}).scalar_one()
        if owned + reserved + 1 > MAX_ROSTER:
            raise ApiError(409, Reason.NO_SLOT, "Your squad is full (22 including leading bids).")
        overseas.check_bid(conn, club_id, auction_id, a0.player_id)

    seq = conn.execute(text("select nextval('bid_seq')")).scalar_one()
    conn.execute(text(
        "insert into bid_maxima (auction_id, bidder_club_id, max_lakh, seq) values (:a,:c,:m,:s) "
        "on conflict (auction_id, bidder_club_id) do update set max_lakh=excluded.max_lakh, "
        "seq=excluded.seq, updated_at=now()"), {"a": auction_id, "c": club_id, "m": max_lakh, "s": seq})
    top = conn.execute(text("select bidder_club_id, max_lakh from bid_maxima where auction_id=:a "
                            "order by max_lakh desc, seq asc limit 2"), {"a": auction_id}).all()
    leader, leader_max = top[0].bidder_club_id, top[0].max_lakh
    price = a["reserve_lakh"]
    if len(top) > 1:
        second = top[1].max_lakh
        price = min(leader_max, max(a["reserve_lakh"], second + min_increment(second)))
    if price_override is not None:  # Buy Now: the owner's fixed price, not the proxy formula
        price = price_override

    # Escrow: only the leader's maximum is held; a losing maximum is recorded but not held.
    if leader == club_id and prior == club_id:
        _escrow(conn, club_id, max_lakh - (mine.max_lakh if mine else 0), key=f"bid:{seq}:topup",
                reason="auction escrow top-up", release=False)
        conn.execute(text("update reservations set max_lakh=:m, updated_at=now() where auction_id=:a"),
                     {"m": max_lakh, "a": auction_id})
    elif leader == club_id:
        if prior is not None:
            old = conn.execute(text("select max_lakh from reservations where auction_id=:a"),
                               {"a": auction_id}).scalar_one()
            _escrow(conn, prior, old, key=f"bid:{seq}:release", reason="outbid release",
                    release=True)
        _escrow(conn, club_id, max_lakh, key=f"bid:{seq}:reserve", reason="auction escrow",
                release=False)
        conn.execute(text(
            "insert into reservations (auction_id, club_id, max_lakh) values (:a,:c,:m) "
            "on conflict (auction_id) do update set club_id=excluded.club_id, "
            "max_lakh=excluded.max_lakh, status='active', updated_at=now()"),
            {"a": auction_id, "c": club_id, "m": max_lakh})

    upd = conn.execute(text(
        "update auctions set current_price_lakh=:p, leading_club_id=:l, bid_count=bid_count+1, "
        "revision=revision+1, updated_at=now(), "
        "end_at = case when end_at - now() <= make_interval(secs => :w) "
        "  then least(greatest(end_at, now() + make_interval(secs => :w)), "
        "             original_end_at + interval '120 seconds') else end_at end "
        "where id=:a returning end_at, revision, bid_count, (end_at > :old_end) as extended"),
        {"p": price, "l": leader, "w": EXTEND_WINDOW_S, "a": auction_id,
         "old_end": a["end_at"]}).one()
    conn.execute(text(
        "insert into bid_history (auction_id,bidder_club_id,seq,max_lakh,price_after_lakh,"
        "leader_after_club_id,extended) values (:a,:c,:s,:m,:p,:l,:x)"),
        {"a": auction_id, "c": club_id, "s": seq, "m": max_lakh, "p": price, "l": leader,
         "x": upd.extended})

    outbox_add(conn, topic=f"auction:{auction_id}", kind="auction.updated",
               resource_id=str(auction_id),
               payload={"price_lakh": price, "end_at": upd.end_at.isoformat(), "status": "open",
                        "bid_count": upd.bid_count, "revision": upd.revision})
    if prior is not None and prior != leader:
        outbox_add(conn, topic=f"club:{prior}", kind="bid.outbid", resource_id=str(auction_id),
                   payload={"auction_id": str(auction_id), "end_at": upd.end_at.isoformat()})
    if leader == club_id and prior != club_id and price_override is None:
        notify(conn, [club_id], "bid.leading", auction_id, price_lakh=price)
    if upd.extended:  # anti-snipe moved the deadline: tell everyone following except the bidder
        notify(conn, followers(conn, auction_id, exclude={club_id}), "auction.extended", auction_id)
    return {"auction_id": str(auction_id), "status": "open", "current_price_lakh": price,
            "end_at": upd.end_at.isoformat(), "leading": leader == club_id,
            "my_max_lakh": max_lakh, "my_escrow_lakh": max_lakh if leader == club_id else 0,
            "min_next_bid_lakh": _min_next(a["reserve_lakh"], price, upd.bid_count),
            "extended": bool(upd.extended), "revision": upd.revision}


# ---------- reads (public projections: never other bidders' maxima, leader identity or escrow) ----

_AUCTION_SELECT = """
select a.id, a.status, a.kind, a.reserve_lakh, a.current_price_lakh, a.end_at, a.bid_count,
       a.revision, a.buy_now_lakh, a.seller_club_id, a.leading_club_id, now() as server_time,
       p.id as pid, p.name, p.role, p.age, p.rating, p.potential, p.batting, p.bowling, p.fielding,
       p.pace_handling, p.spin_handling, p.power, p.accuracy, p.composure, p.bat_hand, p.bowl_style,
       p.nationality, sc.name as seller_name, bm.max_lakh as my_max, a.created_at as listed_at,
       (w.club_id is not null) as watched, (now() >= a.end_at) as past_end
from auctions a join players p on p.id = a.player_id
left join clubs sc on sc.id = a.seller_club_id
left join bid_maxima bm on bm.auction_id = a.id and bm.bidder_club_id = :me
left join auction_watches w on w.auction_id = a.id and w.club_id = :me
"""


def my_state(r: Any, me: UUID) -> str | None:
    """Where this club stands in an auction it bid on (My bids groups). None if it never bid."""
    if r.my_max is None:
        return None
    leading = r.leading_club_id == me
    if r.status == "open":
        if r.past_end:
            return "awaiting_settlement"
        return "leading" if leading else "outbid"
    if r.status == "pending":
        return "awaiting_settlement"
    if r.status == "sold":
        return "won" if leading else "lost"
    if r.status == "cancelled":
        return "cancelled"
    return "expired"


def _project(r: Any, me: UUID) -> dict[str, Any]:
    leading = r.leading_club_id == me
    return {
        "id": r.id, "status": r.status, "kind": r.kind, "reserve_lakh": r.reserve_lakh,
        "current_price_lakh": r.current_price_lakh,
        "min_next_bid_lakh": _min_next(r.reserve_lakh, r.current_price_lakh, r.bid_count),
        "end_at": r.end_at, "server_time": r.server_time, "bid_count": r.bid_count,
        "revision": r.revision, "i_am_seller": r.seller_club_id == me, "i_am_leading": leading,
        "my_max_lakh": r.my_max, "seller_name": r.seller_name,
        "is_system": r.seller_club_id is None, "watched": bool(r.watched), "my_state": my_state(r, me),
        "listed_at": r.listed_at,
        "buy_now_lakh": r.buy_now_lakh if r.status == "open" and r.bid_count == 0 else None,
        "player": with_specialisations({
            "id": r.pid, "name": r.name, "role": r.role, "age": r.age, "rating": r.rating,
            "potential": r.potential, "batting": r.batting, "bowling": r.bowling,
            "fielding": r.fielding, "pace_handling": r.pace_handling,
            "spin_handling": r.spin_handling, "power": r.power, "accuracy": r.accuracy,
            "composure": r.composure, "bat_hand": r.bat_hand, "bowl_style": r.bowl_style,
            "nationality": r.nationality}),
    }


def get_auction(conn: Connection, me: UUID, auction_id: UUID) -> dict[str, Any]:
    r = conn.execute(text(_AUCTION_SELECT + " where a.id=:id"), {"me": me, "id": auction_id}).one_or_none()
    involved = r is not None and (r.seller_club_id == me or r.my_max is not None or r.watched)
    if r is None or (r.status != "open" and not involved):
        raise ApiError(404, Reason.NOT_FOUND, "Auction not found.")
    return _project(r, me)


def my_bids(conn: Connection, me: UUID) -> list[dict[str, Any]]:
    rows = conn.execute(text(_AUCTION_SELECT + " where bm.max_lakh is not null "
                             "order by a.end_at desc, a.id limit 50"), {"me": me}).all()
    return [_project(r, me) for r in rows]


def my_listings(conn: Connection, me: UUID) -> list[dict[str, Any]]:
    rows = conn.execute(text(_AUCTION_SELECT + " where a.seller_club_id=:me "
                             "order by a.created_at desc, a.id limit 50"), {"me": me}).all()
    return [_project(r, me) for r in rows]


def buy_now(conn: Connection, club_id: UUID, auction_id: UUID) -> dict[str, Any]:
    """Buy at the owner's fixed price, only before the first bid. It is a normal escrowed bid at
    that price followed immediately by the normal settlement, in one transaction."""
    from app.domains.market.settlement import settle_auction  # settlement imports nothing from here

    lock_resources(conn, [("auction", str(auction_id))])
    a = conn.execute(text("select status, bid_count, buy_now_lakh, seller_club_id, (now() >= end_at) "
                          "as ended from auctions where id=:a for update"),
                     {"a": auction_id}).one_or_none()
    if a is None:
        raise ApiError(404, Reason.NOT_FOUND, "Auction not found.")
    if a.status != "open" or a.ended:
        raise ApiError(409, Reason.AUCTION_CLOSED, "This auction has closed.")
    if a.seller_club_id == club_id:
        raise ApiError(403, Reason.FORBIDDEN, "You cannot buy your own listing.")
    if a.buy_now_lakh is None or a.bid_count > 0:
        raise ApiError(409, Reason.BUY_NOW_UNAVAILABLE, "Buy Now is not available for this listing.")
    place_bid(conn, club_id, auction_id, a.buy_now_lakh, price_override=a.buy_now_lakh)
    conn.execute(text("update auctions set original_end_at=now(), end_at=now() where id=:a"),
                 {"a": auction_id})
    settle_auction(conn, auction_id)
    return get_auction(conn, club_id, auction_id)


TYPICAL_MIN_SALES = 3
TYPICAL_WINDOW_DAYS = 30
TYPICAL_RATING_BAND = 8
TYPICAL_CONFIDENT_SALES = 10  # PRD MK-06: at least 10 comparables before the range is called reliable
TYPICAL_MAX_SALES = 20  # most recent comparables used


def typical_price(conn: Connection, player_id: UUID) -> dict[str, Any]:
    """Median final price of recent peer sales of the same role and a similar rating, with the
    middle-half range (25th to 75th percentile) so a buyer sees the spread, not one number.
    A guide for sellers and buyers, never a limit. Aggregate only: no club or bid is exposed.
    Fewer than TYPICAL_MIN_SALES comparable sales means no number rather than an invented one;
    fewer than TYPICAL_CONFIDENT_SALES is labelled low confidence."""
    me = conn.execute(text("select role, rating from players where id=:p"), {"p": player_id}).first()
    if me is None:
        raise ApiError(404, Reason.NOT_FOUND, "Player not found.")
    row = conn.execute(text(
        "select count(*) as n, percentile_disc(0.5) within group (order by price) as med, "
        "percentile_disc(0.25) within group (order by price) as lo, "
        "percentile_disc(0.75) within group (order by price) as hi from ("
        "select a.current_price_lakh as price from auctions a join players p on p.id=a.player_id "
        "where a.status='sold' and a.kind='peer' and p.role=:r and abs(p.rating-:g) <= :band "
        f"and a.updated_at > now() - interval '{TYPICAL_WINDOW_DAYS} days' "
        "order by a.updated_at desc limit :lim) recent"),
        {"r": me.role, "g": me.rating, "band": TYPICAL_RATING_BAND, "lim": TYPICAL_MAX_SALES}).one()
    base = {"sample_size": int(row.n), "window_days": TYPICAL_WINDOW_DAYS}
    if row.n < TYPICAL_MIN_SALES:
        return {"typical_lakh": None, "low_lakh": None, "high_lakh": None, "confidence": "none", **base}
    return {"typical_lakh": int(row.med), "low_lakh": int(row.lo), "high_lakh": int(row.hi),
            "confidence": "normal" if row.n >= TYPICAL_CONFIDENT_SALES else "low", **base}
