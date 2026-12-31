"""Club creation: one account -> one club, welcome funds posted atomically and exactly once."""
import re
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.core.moderation import check_name
from app.db import lock_resources
from app.domains.players.starter import create_starter_roster
from app.domains.wallet.ledger import Entry, ensure_club_accounts, post, system_account

WELCOME_PURSE = 4000  # lakh = Rs 40 Cr (ADR 0003)
WELCOME_COINS = 250


def normalize(name: str) -> str:
    return re.sub(r"\s+", " ", name.strip()).casefold()


def create_club(conn: Connection, account_id: UUID, name: str, city: str) -> dict[str, Any]:
    lock_resources(conn, [("account", str(account_id))])
    existing = conn.execute(text("select id,name,city,version from clubs where account_id=:a"),
                            {"a": account_id}).one_or_none()
    if existing is not None:  # retry-safe: same club, funds already posted once
        return {"id": existing.id, "name": existing.name, "city": existing.city,
                "version": existing.version}
    check_name(name, "name")
    check_name(city, "city")
    norm = normalize(name)
    taken = conn.execute(text("select 1 from clubs where name_normalized=:n"), {"n": norm}).first()
    if taken:
        raise ApiError(409, Reason.INVALID, "That club name is taken.", details={"field": "name"})
    club = conn.execute(
        text("insert into clubs (account_id,name,name_normalized,city) values (:a,:n,:nn,:c) "
             "returning id,name,city,version"),
        {"a": account_id, "n": name.strip(), "nn": norm, "c": city.strip()}).one()
    accts = ensure_club_accounts(conn, club.id)
    for cur, amount in (("purse", WELCOME_PURSE), ("coins", WELCOME_COINS)):
        mint = system_account(conn, "mint", cur, "mint")
        post(conn, business_key=f"welcome:{club.id}:{cur}", currency=cur, source="welcome",
             reason="welcome", actor="system", ref=str(club.id),
             entries=[Entry(mint, -amount), Entry(accts[(cur, "available")], amount)])
    create_starter_roster(conn, club.id)
    conn.execute(text("update accounts set status='active', version=version+1, updated_at=now() "
                      "where id=:a and status='onboarding'"), {"a": account_id})
    return {"id": club.id, "name": club.name, "city": club.city, "version": club.version}
