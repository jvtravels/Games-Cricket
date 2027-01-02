"""Auction settlement: expiry, transfer, fee burn, escrow refunds. Idempotent and atomic.

Runs inside one transaction (the job's). Lock convention (same as bid/cancel): the auction lock
first and alone, then player, both clubs and every touched ledger account in one sorted call.
A settled auction is never settled again (status guard under the auction lock)."""
import time
from uuid import UUID

from sqlalchemy import Connection, Engine, text

from app.core.money import fee_lakh
from app.db import lock_resources, run_in_transaction
from app.domains.market.auctions import followers, notify, over_pair_cap
from app.domains.players.starter import MAX_ROSTER, best_lineup_for, roster_legal_without
from app.domains.squad import overseas
from app.domains.wallet.ledger import Entry, ensure_club_accounts, post, system_account
from app.workers import sweep
from app.workers.queue import Job, enqueue, outbox_add


def _recompute_lineup(conn: Connection, club_id: UUID) -> None:
    """Rebuild the saved lineup with the frozen engine's default after the squad changed."""
    xi, bench = best_lineup_for(conn, club_id)
    conn.execute(text("delete from lineup_members where club_id=:c"), {"c": club_id})
    for kind, ids in (("XI", xi), ("bench", bench)):
        for i, pid in enumerate(ids, start=1):
            conn.execute(text("insert into lineup_members (club_id,player_id,kind,ordinal) "
                              "values (:c,:p,:k,:o)"), {"c": club_id, "p": UUID(pid), "k": kind, "o": i})


def _finish(conn: Connection, auction_id: UUID, status: str, reason: str) -> None:
    conn.execute(text("update auctions set status=:s, revision=revision+1, updated_at=now() "
                      "where id=:a"), {"s": status, "a": auction_id})
    outbox_add(conn, topic=f"auction:{auction_id}", kind="auction.closed", resource_id=str(auction_id),
               payload={"status": status, "reason": reason})
    # Everyone who bid or watched hears the outcome; the winner gets auction.won/cancelled instead.
    buyer = conn.execute(text("select leading_club_id from auctions where id=:a"), {"a": auction_id}).scalar_one()
    notify(conn, followers(conn, auction_id, exclude={buyer} if buyer else None), "auction.ended", auction_id,
           status=status)


def settle_auction(conn: Connection, auction_id: UUID) -> str:
    """Returns 'sold' | 'expired' | 'cancelled' | 'not_due' | 'deferred' | 'already_done' | 'missing'."""
    lock_resources(conn, [("auction", str(auction_id))])
    a = conn.execute(text(
        "select *, (now() >= end_at) as due from auctions where id=:a for update"),
        {"a": auction_id}).mappings().one_or_none()
    if a is None:
        return "missing"
    if a["status"] != "open":
        return "already_done"
    if not a["due"]:
        return "not_due"
    buyer, seller = a["leading_club_id"], a["seller_club_id"]
    if buyer is None:
        _finish(conn, auction_id, "expired", "no_bids")
        return "expired"

    if seller is not None and conn.execute(text(
            "select 1 from fixture_clubs where club_id=:c and live limit 1"), {"c": seller}).first():
        return "deferred"  # the seller is mid-match: keep the auction open, settle after it ends (ADR 0004)
    res = conn.execute(text("select max_lakh from reservations where auction_id=:a and "
                            "status='active'"), {"a": auction_id}).one()
    clubs = [("club", str(c)) for c in (buyer, seller) if c is not None]
    accts = {c: ensure_club_accounts(conn, c) for c in (buyer, seller) if c is not None}
    burn = system_account(conn, "market_fee" if seller is not None else "system_lot_sink",
                          "purse", "burn")
    ledger = [("ledger", str(v)) for m in accts.values() for v in m.values()] + [("ledger", str(burn))]
    lock_resources(conn, [("player", str(a["player_id"])), *clubs, *ledger])

    overseas.stamp(conn, [a["player_id"]])  # a player without a nationality takes their fixed one now
    player = conn.execute(text("select club_id, status from players where id=:p"),
                          {"p": a["player_id"]}).one()
    owned_by_buyer = conn.execute(text("select count(*) from players where club_id=:c and "
                                       "status='owned'"), {"c": buyer}).scalar_one()
    bad = None
    if player.club_id != seller or player.status != ("owned" if seller is not None else "system_pool"):
        bad = "player_unavailable"
    elif owned_by_buyer + 1 > MAX_ROSTER:
        bad = "buyer_squad_full"
    elif overseas.would_exceed(conn, buyer, [a["player_id"]]):
        bad = "buyer_overseas_full"
    elif seller is not None and not roster_legal_without(conn, seller, {str(a["player_id"])}):
        bad = "seller_squad_invalid"
    elif seller is not None and over_pair_cap(conn, buyer, seller, a["current_price_lakh"]):
        bad = "pair_cap"  # too much purse already moved between these two clubs this week
    if bad:  # cancel safely: release the escrow, nothing moves
        post(conn, business_key=f"settle:{auction_id}:release", currency="purse", source="auction",
             reason="auction cancelled: escrow released", actor="system:settlement",
             entries=[Entry(accts[buyer][("purse", "escrow")], -res.max_lakh),
                      Entry(accts[buyer][("purse", "available")], res.max_lakh)])
        conn.execute(text("update reservations set status='released', updated_at=now() "
                          "where auction_id=:a"), {"a": auction_id})
        _finish(conn, auction_id, "cancelled", bad)
        outbox_add(conn, topic=f"club:{buyer}", kind="auction.cancelled", resource_id=str(auction_id),
                   payload={"auction_id": str(auction_id), "reason": bad})
        return "cancelled"

    price = a["current_price_lakh"]
    fee = fee_lakh(price) if seller is not None else 0
    entries = [Entry(accts[buyer][("purse", "escrow")], -res.max_lakh)]
    if price < res.max_lakh:
        entries.append(Entry(accts[buyer][("purse", "available")], res.max_lakh - price))
    if seller is not None:
        entries.append(Entry(accts[seller][("purse", "available")], price - fee))
        entries.append(Entry(burn, fee))
    else:  # system lot: the whole price leaves circulation
        entries.append(Entry(burn, price))
    post(conn, business_key=f"settle:{auction_id}:sale", currency="purse", source="auction",
         reason="auction sale", actor="system:settlement", ref=str(auction_id),
         metadata={"price_lakh": price, "fee_lakh": fee}, entries=entries)

    conn.execute(text("update players set club_id=:b, status='owned', version=version+1, "
                      "updated_at=now() where id=:p"), {"b": buyer, "p": a["player_id"]})
    conn.execute(text("insert into player_history (player_id,club_id,from_status,to_status,reason,from_club_id,"
                      "to_club_id,price_lakh,ref_kind,ref_id) values (:p,:b,:fs,'owned','auction',:sc,:b,:pr,'auction',:a)"),
                 {"p": a["player_id"], "b": buyer, "fs": player.status, "sc": seller, "pr": price, "a": auction_id})
    conn.execute(text("update reservations set status='settled', updated_at=now() where auction_id=:a"),
                 {"a": auction_id})
    for c in (seller, buyer):
        if c is None:
            continue
        in_lineup = conn.execute(text("select 1 from lineup_members where club_id=:c and "
                                      "player_id=:p"), {"c": c, "p": a["player_id"]}).first()
        if c == seller and in_lineup:
            conn.execute(text("delete from lineup_members where club_id=:c and player_id=:p"),
                         {"c": c, "p": a["player_id"]})
            _recompute_lineup(conn, c)
        conn.execute(text("update clubs set roster_version=roster_version+1 where id=:c"), {"c": c})
    _finish(conn, auction_id, "sold", "sold")
    outbox_add(conn, topic=f"club:{buyer}", kind="auction.won", resource_id=str(auction_id),
               payload={"auction_id": str(auction_id), "price_lakh": price})
    if seller is not None:
        outbox_add(conn, topic=f"club:{seller}", kind="auction.sold", resource_id=str(auction_id),
                   payload={"auction_id": str(auction_id), "price_lakh": price, "fee_lakh": fee})
    return "sold"


def handle_settle(conn: Connection, job: Job) -> None:
    """Job handler. If the deadline moved (anti-snipe) it re-schedules itself for the new end."""
    auction_id = UUID(job.ref or "")
    result = settle_auction(conn, auction_id)
    if result == "not_due":
        end = conn.execute(text("select extract(epoch from end_at)::bigint as e, "
                                "greatest(0, extract(epoch from (end_at - now()))) as left_s "
                                "from auctions where id=:a"), {"a": auction_id}).one()
        enqueue(conn, kind="auction.settle", dedupe_key=f"settle:{auction_id}:{end.e}",
                ref=str(auction_id), run_in_seconds=float(end.left_s) + 1)
    elif result == "deferred":  # seller is playing: look again in a minute (settle_due also sweeps it)
        enqueue(conn, kind="auction.settle", dedupe_key=f"settle:{auction_id}:defer:{int(time.time()) // 60}",
                ref=str(auction_id), run_in_seconds=60.0)


def settle_due(engine: Engine, limit: int = 50) -> dict[str, str]:
    """Worker safety net: settle anything past its deadline, one transaction per auction, so a
    lost job never strands an auction and one bad auction cannot block the rest."""
    ids = run_in_transaction(engine, lambda c: [r.id for r in c.execute(text(
        "select id from auctions where status='open' and end_at <= now() order by end_at limit :n"),
        {"n": limit})])
    out: dict[str, str] = {}
    for i in ids:
        r = sweep.item("auction.settle", i, lambda i=i: run_in_transaction(  # type: ignore[misc]
            engine, lambda c: settle_auction(c, i)))
        if r is not None:
            out[str(i)] = r
    return out
