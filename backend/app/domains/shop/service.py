"""Cosmetic shop (flag shop, default off). Fixed catalogue priced in Coins; items have no gameplay effect.
Coins are burned through the ledger (source 'shop'). Never purchasable with money. A new sink needs a
simulation report before the flag goes on (CLAUDE.md rule amendment c)."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources
from app.domains.wallet.ledger import Entry, ensure_club_accounts, post, system_account


def _require(conn: Connection) -> None:
    on = conn.execute(text("select coalesce((select enabled from feature_flags where name='shop'), false)")
                      ).scalar_one()
    if not on:
        raise ApiError(404, Reason.NOT_FOUND, "Not available.")


def _item(conn: Connection, sku: str) -> Any:
    row = conn.execute(text("select sku,kind,name,price_coins from shop_items where sku=:s and active"),
                       {"s": sku}).one_or_none()
    if row is None:
        raise ApiError(404, Reason.NOT_FOUND, "No such item.")
    return row


def catalogue(conn: Connection, club_id: UUID) -> dict[str, Any]:
    _require(conn)
    rows = conn.execute(text(
        "select i.sku,i.kind,i.name,i.price_coins,(ci.sku is not null) as owned,(ce.sku is not null) as equipped "
        "from shop_items i left join club_items ci on ci.sku=i.sku and ci.club_id=:c "
        "left join club_equipped ce on ce.sku=i.sku and ce.club_id=:c where i.active order by i.sort, i.sku"),
        {"c": club_id}).mappings().all()
    return {"items": [dict(r) for r in rows]}


def buy(conn: Connection, club_id: UUID, sku: str) -> dict[str, Any]:
    _require(conn)
    item = _item(conn, sku)
    lock_resources(conn, [("shop", str(club_id))])
    if conn.execute(text("select 1 from club_items where club_id=:c and sku=:s"),
                    {"c": club_id, "s": sku}).first() is not None:
        raise ApiError(409, Reason.ALREADY_OWNED, "You already own this item.")
    accts = ensure_club_accounts(conn, club_id)
    sink = system_account(conn, "shop_sink", "coins", "burn")
    tx = None
    if item.price_coins > 0:
        tx, _ = post(conn, business_key=f"shop:{club_id}:{sku}", currency="coins", source="shop",
                     reason=f"shop {sku}", actor="club", ref=str(club_id),
                     entries=[Entry(accts[("coins", "available")], -item.price_coins),
                              Entry(sink, item.price_coins)],
                     metadata={"sku": sku})
    conn.execute(text("insert into club_items (club_id,sku,journal_tx_id) values (:c,:s,:t)"),
                 {"c": club_id, "s": sku, "t": tx})
    return {"sku": sku, "price_coins": item.price_coins}


def equip(conn: Connection, club_id: UUID, sku: str) -> dict[str, Any]:
    _require(conn)
    item = _item(conn, sku)
    lock_resources(conn, [("shop", str(club_id))])
    if conn.execute(text("select 1 from club_items where club_id=:c and sku=:s"),
                    {"c": club_id, "s": sku}).first() is None:
        raise ApiError(409, Reason.NOT_OWNED, "Buy this item before equipping it.")
    conn.execute(text("insert into club_equipped (club_id,kind,sku) values (:c,:k,:s) "
                      "on conflict (club_id,kind) do update set sku=excluded.sku"),
                 {"c": club_id, "k": item.kind, "s": sku})
    return {"sku": sku, "kind": item.kind}
