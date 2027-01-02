"""Direct trades (ADR 0004): a private offer to one named club, 1-for-1 up to 2-for-2 players
plus an optional purse top-up paid by the proposer, or a pure purse-for-player purchase.

Money: the proposer escrows top-up + 5% fee (rounded half-to-even, min 1) when the offer is made.
Accept pays the top-up to the recipient and burns the fee; decline/cancel/expire/counter release it.
Authorization: a caller who is not one of the two clubs gets 404 before any lock is taken.
Locks: an existing offer's lock first and alone, then players, both clubs and every touched ledger
account in one sorted call (same convention as auctions). A player sits in at most one open offer
(partial unique index) and cannot be in a live auction; the listing path checks the converse."""
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import Connection, Engine, text

from app.config import settings
from app.core.errors import ApiError, Reason
from app.core.money import fee_lakh
from app.db import lock_resources, run_in_transaction
from app.domains.market.auctions import PAIR_WEEKLY_CAP_LAKH, pair_flow, require_not_live
from app.domains.market.settlement import _recompute_lineup
from app.domains.players.specialisations import with_specialisations
from app.domains.players.starter import MAX_ROSTER, roster_legal_without
from app.domains.squad import overseas
from app.domains.wallet.ledger import Entry, ensure_club_accounts, post, system_account
from app.workers import sweep
from app.workers.queue import outbox_add

MAX_PER_SIDE = 2
MAX_TOPUP_LAKH = 1500
DAILY_OFFER_CAP = 5
EXPIRY_HOURS = 24


def _lock_all(conn: Connection, players: list[UUID], clubs: list[UUID]) -> dict[UUID, dict[Any, UUID]]:
    lock_resources(conn, [("player", str(p)) for p in players] + [("club", str(c)) for c in clubs])
    accts = {c: ensure_club_accounts(conn, c) for c in clubs}
    lock_resources(conn, [("ledger", str(v)) for m in accts.values() for v in m.values()])
    return accts


def _receive_cap_on(conn: Connection) -> bool:
    return bool(conn.execute(text("select coalesce((select enabled from feature_flags "
                                  "where name='receive_cap'), false)")).scalar_one())


def _check_receive_cap(conn: Connection, recipient: UUID, topup: int) -> None:
    """Collusion limit: a club may receive only so much top-up purse per window, across every counterparty.
    Off unless the receive_cap flag is on. Counts accepted top-ups only (what the simulation modelled)."""
    if topup <= 0 or not _receive_cap_on(conn):
        return
    got = conn.execute(text(
        "select coalesce(sum(topup_lakh),0) from trade_offers where status='accepted' and "
        "recipient_club_id=:c and closed_at > now() - make_interval(days => :d)"),
        {"c": recipient, "d": settings.receive_cap_days}).scalar_one()
    if int(got) + topup > settings.receive_cap_lakh:
        raise ApiError(409, Reason.TRADE_CAP, "That club cannot receive more purse in trades right now.")


def _pair_flow(conn: Connection, a: UUID, b: UUID) -> int:
    return pair_flow(conn, a, b)


def create_offer(conn: Connection, proposer: UUID, recipient: UUID, give: list[UUID],
                 get: list[UUID], topup: int, counter_of: UUID | None = None) -> UUID:
    if proposer == recipient:
        raise ApiError(422, Reason.INVALID, "You cannot trade with yourself.")
    if len(set(give)) != len(give) or len(set(get)) != len(get):
        raise ApiError(422, Reason.INVALID, "Duplicate players in the offer.")
    if not get or len(give) > MAX_PER_SIDE or len(get) > MAX_PER_SIDE:
        raise ApiError(422, Reason.INVALID, "A trade needs 1-2 players you want, and offers up to 2.")
    if not 0 <= topup <= MAX_TOPUP_LAKH:
        raise ApiError(422, Reason.INVALID, "Money added is outside the allowed range shown on the form.")
    if not give and topup == 0:
        raise ApiError(422, Reason.INVALID, "A trade needs a player or a payment from you.")
    accts = _lock_all(conn, [*give, *get], [proposer, recipient])
    if conn.execute(text("select 1 from clubs where id=:c and not is_platform and released_at is null"), {"c": recipient}).first() is None:
        raise ApiError(404, Reason.NOT_FOUND, "Club not found.")
    require_not_live(conn, proposer, recipient)
    for pids, owner in ((give, proposer), (get, recipient)):
        for pid in pids:
            p = conn.execute(text(
                "select nontradable, (starter_lock_until is not null and starter_lock_until > now()) "
                "as locked from players where id=:p and club_id=:c and status='owned'"),
                {"p": pid, "c": owner}).one_or_none()
            if p is None:
                raise ApiError(404, Reason.NOT_FOUND, "A player in this offer is not in the right squad.")
            if p.nontradable or p.locked:
                raise ApiError(409, Reason.STARTER_LOCK, "A player in this offer cannot be traded yet.")
            if conn.execute(text("select 1 from auctions where player_id=:p and status in "
                                 "('open','pending')"), {"p": pid}).first():
                raise ApiError(409, Reason.ALREADY_LISTED, "A player in this offer is listed for auction.")
            if conn.execute(text("select 1 from trade_items where player_id=:p and open"),
                            {"p": pid}).first():
                raise ApiError(409, Reason.ALREADY_LISTED, "A player in this offer is in another trade.")
    if conn.execute(text("select count(*) from trade_offers where proposer_club_id=:c and "
                         "created_at > now() - interval '24 hours'"), {"c": proposer}).scalar_one() >= DAILY_OFFER_CAP:
        raise ApiError(429, Reason.TRADE_CAP, "Daily trade offer limit reached.")
    if _pair_flow(conn, proposer, recipient) + topup > PAIR_WEEKLY_CAP_LAKH:
        raise ApiError(409, Reason.TRADE_CAP, "Weekly purse limit with this club reached.")
    _check_receive_cap(conn, recipient, topup)
    fee = fee_lakh(topup) if topup > 0 else 0
    oid = uuid4()
    if topup + fee > 0:
        avail = accts[proposer][("purse", "available")]
        esc = accts[proposer][("purse", "escrow")]
        post(conn, business_key=f"trade:{oid}:escrow", currency="purse", source="trade",
             reason="trade offer: top-up escrowed", actor=f"club:{proposer}", ref=str(oid),
             entries=[Entry(avail, -(topup + fee)), Entry(esc, topup + fee)])
    conn.execute(text(
        "insert into trade_offers (id, proposer_club_id, recipient_club_id, topup_lakh, fee_lakh, "
        "counter_of, expires_at) values (:i,:p,:r,:t,:f,:co, now() + make_interval(hours => :h))"),
        {"i": oid, "p": proposer, "r": recipient, "t": topup, "f": fee, "co": counter_of,
         "h": EXPIRY_HOURS})
    for side, pids in (("give", give), ("get", get)):
        for pid in pids:
            conn.execute(text("insert into trade_items (offer_id, player_id, side) values (:o,:p,:s)"),
                         {"o": oid, "p": pid, "s": side})
    outbox_add(conn, topic=f"club:{recipient}", kind="trade.offered", resource_id=str(oid),
               payload={"offer_id": str(oid)})
    return oid


def _load(conn: Connection, offer_id: UUID) -> Any:
    lock_resources(conn, [("trade", str(offer_id))])
    o = conn.execute(text("select *, (now() >= expires_at) as due from trade_offers where id=:i "
                          "for update"), {"i": offer_id}).mappings().one_or_none()
    if o is None:
        raise ApiError(404, Reason.NOT_FOUND, "Offer not found.")
    return o


def _item_ids(conn: Connection, offer_id: UUID) -> tuple[list[UUID], list[UUID]]:
    rows = conn.execute(text("select player_id, side from trade_items where offer_id=:o "
                             "order by player_id"), {"o": offer_id}).all()
    return ([r.player_id for r in rows if r.side == "give"],
            [r.player_id for r in rows if r.side == "get"])


def _close(conn: Connection, o: Any, status: str, accts: dict[UUID, dict[Any, UUID]]) -> None:
    """Release escrow, unlock players, mark closed. Caller holds all locks."""
    hold = o["topup_lakh"] + o["fee_lakh"]
    if hold > 0 and status != "accepted":
        a = accts[o["proposer_club_id"]]
        post(conn, business_key=f"trade:{o['id']}:release", currency="purse", source="trade",
             reason=f"trade offer {status}: escrow released", actor="system:trades", ref=str(o["id"]),
             entries=[Entry(a[("purse", "escrow")], -hold), Entry(a[("purse", "available")], hold)])
    conn.execute(text("update trade_items set open=false where offer_id=:o"), {"o": o["id"]})
    conn.execute(text("update trade_offers set status=:s, closed_at=now() where id=:o"),
                 {"s": status, "o": o["id"]})


def _require_party(conn: Connection, club: UUID, offer_id: UUID) -> None:
    """Authorize before any lock: the two clubs on an offer never change, so an unlocked read is safe.
    A non-party gets the same 404 as a missing offer and never queues on the offer's locks."""
    if conn.execute(text("select 1 from trade_offers where id=:i and :c in (proposer_club_id, recipient_club_id)"),
                    {"i": offer_id, "c": club}).first() is None:
        raise ApiError(404, Reason.NOT_FOUND, "Offer not found.")


def _prep(conn: Connection, offer_id: UUID) -> tuple[Any, dict[UUID, dict[Any, UUID]]]:
    o = _load(conn, offer_id)
    give, get = _item_ids(conn, offer_id)
    accts = _lock_all(conn, [*give, *get], [o["proposer_club_id"], o["recipient_club_id"]])
    o = conn.execute(text("select *, (now() >= expires_at) as due from trade_offers where id=:i"),
                     {"i": offer_id}).mappings().one()
    return o, accts


def decline(conn: Connection, club: UUID, offer_id: UUID) -> dict[str, Any]:
    _require_party(conn, club, offer_id)
    o, accts = _prep(conn, offer_id)
    if club != o["recipient_club_id"]:
        raise ApiError(403, Reason.FORBIDDEN, "Only the recipient can decline.")
    _require_open(o)
    _close(conn, o, "declined", accts)
    outbox_add(conn, topic=f"club:{o['proposer_club_id']}", kind="trade.declined",
               resource_id=str(offer_id), payload={"offer_id": str(offer_id)})
    return get_offer(conn, club, offer_id)


def cancel(conn: Connection, club: UUID, offer_id: UUID) -> dict[str, Any]:
    _require_party(conn, club, offer_id)
    o, accts = _prep(conn, offer_id)
    if club != o["proposer_club_id"]:
        raise ApiError(403, Reason.FORBIDDEN, "Only the proposer can cancel.")
    _require_open(o)
    _close(conn, o, "cancelled", accts)
    return get_offer(conn, club, offer_id)


def _require_open(o: Any) -> None:
    if o["status"] != "open":
        raise ApiError(409, Reason.TRADE_CLOSED, "This offer is no longer open.")


def counter(conn: Connection, club: UUID, offer_id: UUID, give: list[UUID], get: list[UUID],
            topup: int) -> dict[str, Any]:
    """The recipient answers with a new offer; the original is closed as 'countered'."""
    _require_party(conn, club, offer_id)
    o, accts = _prep(conn, offer_id)
    if club != o["recipient_club_id"]:
        raise ApiError(403, Reason.FORBIDDEN, "Only the recipient can counter.")
    _require_open(o)
    _close(conn, o, "countered", accts)
    new = create_offer(conn, club, o["proposer_club_id"], give, get, topup, counter_of=offer_id)
    return get_offer(conn, club, new)


def accept(conn: Connection, club: UUID, offer_id: UUID) -> dict[str, Any]:
    _require_party(conn, club, offer_id)
    o, accts = _prep(conn, offer_id)
    if club != o["recipient_club_id"]:
        raise ApiError(403, Reason.FORBIDDEN, "Only the recipient can accept.")
    _require_open(o)
    prop, rec = o["proposer_club_id"], o["recipient_club_id"]
    if o["due"]:
        _close(conn, o, "expired", accts)
        return get_offer(conn, club, offer_id)  # the expiry is committed; report the final state
    require_not_live(conn, prop, rec)
    give, get = _item_ids(conn, offer_id)
    for pids, owner in ((give, prop), (get, rec)):
        for pid in pids:
            if conn.execute(text("select 1 from players where id=:p and club_id=:c and status='owned'"),
                            {"p": pid, "c": owner}).first() is None:
                raise ApiError(409, Reason.TRADE_CLOSED, "A player is no longer available.")
    if _pair_flow(conn, prop, rec) + o["topup_lakh"] > PAIR_WEEKLY_CAP_LAKH:
        raise ApiError(409, Reason.TRADE_CAP, "Weekly purse limit with this club reached.")
    _check_receive_cap(conn, rec, o["topup_lakh"])
    overseas.stamp(conn, [*give, *get])
    before = {c: len(overseas.overseas_ids(conn, c) or set()) for c in (prop, rec)}
    for pid in give:
        conn.execute(text("update players set club_id=:c, version=version+1, updated_at=now() "
                          "where id=:p"), {"c": rec, "p": pid})
        conn.execute(text("insert into player_history (player_id,club_id,from_status,to_status,reason,from_club_id,"
                          "to_club_id,ref_kind,ref_id) values (:p,:c,'owned','owned','trade',:f,:c,'trade',:o)"),
                     {"p": pid, "c": rec, "f": prop, "o": offer_id})
    for pid in get:
        conn.execute(text("update players set club_id=:c, version=version+1, updated_at=now() "
                          "where id=:p"), {"c": prop, "p": pid})
        conn.execute(text("insert into player_history (player_id,club_id,from_status,to_status,reason,from_club_id,"
                          "to_club_id,ref_kind,ref_id) values (:p,:c,'owned','owned','trade',:f,:c,'trade',:o)"),
                     {"p": pid, "c": prop, "f": rec, "o": offer_id})
    for c in (prop, rec):
        n = conn.execute(text("select count(*) from players where club_id=:c and status='owned'"),
                         {"c": c}).scalar_one()
        if n > MAX_ROSTER:
            raise ApiError(409, Reason.NO_SLOT, "The trade would put a squad above 22 players.")
        if not roster_legal_without(conn, c, set()):
            raise ApiError(409, Reason.ROSTER_INVALID,
                           "The trade would leave a squad too small or unbalanced.")
        overseas.check_after_move(conn, c, before[c])
    hold = o["topup_lakh"] + o["fee_lakh"]
    if hold > 0:
        burn = system_account(conn, "trade_fee", "purse", "burn")
        lock_resources(conn, [("ledger", str(burn))])
        entries = [Entry(accts[prop][("purse", "escrow")], -hold)]
        if o["topup_lakh"] > 0:
            entries.append(Entry(accts[rec][("purse", "available")], o["topup_lakh"]))
        if o["fee_lakh"] > 0:
            entries.append(Entry(burn, o["fee_lakh"]))
        post(conn, business_key=f"trade:{offer_id}:settle", currency="purse", source="trade",
             reason="trade settled", actor="system:trades", ref=str(offer_id), entries=entries,
             metadata={"topup_lakh": o["topup_lakh"], "fee_lakh": o["fee_lakh"]})
    for c in (prop, rec):
        _recompute_lineup(conn, c)
        conn.execute(text("update clubs set roster_version=roster_version+1 where id=:c"), {"c": c})
    _close(conn, o, "accepted", accts)
    conn.execute(text(
        "insert into trade_receipts (offer_id, proposer_club_id, recipient_club_id, give_player_ids, "
        "get_player_ids, topup_lakh, fee_lakh) values (:o,:p,:r,:g,:t,:u,:f)"),
        {"o": offer_id, "p": prop, "r": rec, "g": give, "t": get, "u": o["topup_lakh"],
         "f": o["fee_lakh"]})
    outbox_add(conn, topic=f"club:{prop}", kind="trade.accepted", resource_id=str(offer_id),
               payload={"offer_id": str(offer_id)})
    return get_offer(conn, club, offer_id)


def expire_offer(conn: Connection, offer_id: UUID) -> str:
    o, accts = _prep(conn, offer_id)
    if o["status"] != "open":
        return "already_done"
    if not o["due"]:
        return "not_due"
    _close(conn, o, "expired", accts)
    outbox_add(conn, topic=f"club:{o['proposer_club_id']}", kind="trade.expired",
               resource_id=str(offer_id), payload={"offer_id": str(offer_id)})
    return "expired"


def expire_due(engine: Engine, limit: int = 50) -> int:
    ids = run_in_transaction(engine, lambda c: [r.id for r in c.execute(text(
        "select id from trade_offers where status='open' and expires_at <= now() "
        "order by expires_at limit :n"), {"n": limit})])
    n = 0
    for oid in ids:
        if sweep.item("trade.expire", oid, lambda oid=oid: run_in_transaction(  # type: ignore[misc]
                engine, lambda c: expire_offer(c, oid))) == "expired":
            n += 1
    return n


_PLAYER_COLS = ("p.id, p.name, p.role, p.age, p.rating, p.potential, p.batting, p.bowling, p.fielding, "
                "p.pace_handling, p.spin_handling, p.power, p.accuracy, p.composure, p.bat_hand, p.bowl_style, "
                "p.nationality")


def _view(conn: Connection, me: UUID, o: Any) -> dict[str, Any]:
    items = conn.execute(text(
        f"select ti.side, {_PLAYER_COLS} from trade_items ti join players p on p.id=ti.player_id "
        "where ti.offer_id=:o order by p.rating desc, p.id"), {"o": o["id"]}).mappings().all()
    names = {r.id: r.name for r in conn.execute(text(
        "select id, name from clubs where id in (:a,:b)"),
        {"a": o["proposer_club_id"], "b": o["recipient_club_id"]})}
    mine = o["proposer_club_id"] == me
    return {
        "id": o["id"], "status": o["status"], "direction": "sent" if mine else "received",
        "other_club_name": names[o["recipient_club_id"] if mine else o["proposer_club_id"]],
        "other_club_id": o["recipient_club_id"] if mine else o["proposer_club_id"],
        "topup_lakh": o["topup_lakh"], "fee_lakh": o["fee_lakh"] if mine else 0,
        "counter_of": o["counter_of"], "expires_at": o["expires_at"], "created_at": o["created_at"],
        "give": [with_specialisations({k: v for k, v in r.items() if k != "side"})
                 for r in items if r["side"] == "give"],
        "get": [with_specialisations({k: v for k, v in r.items() if k != "side"})
                for r in items if r["side"] == "get"],
    }


def get_offer(conn: Connection, me: UUID, offer_id: UUID) -> dict[str, Any]:
    o = conn.execute(text("select * from trade_offers where id=:i"), {"i": offer_id}).mappings().one_or_none()
    if o is None or me not in (o["proposer_club_id"], o["recipient_club_id"]):
        raise ApiError(404, Reason.NOT_FOUND, "Offer not found.")
    return _view(conn, me, o)


def list_offers(conn: Connection, me: UUID) -> list[dict[str, Any]]:
    rows = conn.execute(text(
        "select * from trade_offers where proposer_club_id=:m or recipient_club_id=:m "
        "order by created_at desc, id limit 50"), {"m": me}).mappings().all()
    return [_view(conn, me, o) for o in rows]
