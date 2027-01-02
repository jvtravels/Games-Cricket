"""Club creation: one account -> one club, welcome funds posted atomically and exactly once."""
import re
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.core.moderation import check_name
from app.core.names import check_shape, skeleton
from app.core.regions import COUNTRY_CURRENCY
from app.db import lock_resources
from app.domains.clubs import countries
from app.domains.players.starter import create_starter_roster
from app.domains.wallet.ledger import Entry, ensure_club_accounts, post, system_account

WELCOME_PURSE = 4000  # lakh = Rs 40 Cr (ADR 0003)
WELCOME_COINS = 250


def normalize(name: str) -> str:
    return re.sub(r"\s+", " ", name.strip()).casefold()


def _ensure_free(conn: Connection, norm: str, skel: str) -> None:
    row = conn.execute(text("select name_normalized from clubs where name_skeleton=:k"), {"k": skel}).first()
    if row is None:
        return
    if row.name_normalized == norm:
        raise ApiError(409, Reason.INVALID, "That club name is taken.", details={"field": "name"})
    raise ApiError(409, Reason.INVALID, "That name is too close to an existing club. Try something more distinct.",
                   details={"field": "name"})


def name_check(conn: Connection, name: str) -> dict[str, Any]:
    """Availability for the sign-up form. Never raises for a bad name; says why instead."""
    try:
        v = check_shape(name, "name")
        check_name(v, "name")
        _ensure_free(conn, normalize(v), skeleton(v))
    except ApiError as e:
        if e.status == 409:
            return {"available": False, "reason": "taken", "message": e.message, "suggestions": _suggest(conn, v)}
        return {"available": False, "reason": "invalid", "message": e.message, "suggestions": []}
    return {"available": True, "reason": "ok", "message": "Available.", "suggestions": []}


def _suggest(conn: Connection, v: str) -> list[str]:
    out: list[str] = []
    for tail in (" XI", " United", " 2", " Royals", " Rising"):
        cand = (v[: 32 - len(tail)].rstrip() + tail)
        if conn.execute(text("select 1 from clubs where name_skeleton=:k"), {"k": skeleton(cand)}).first() is None:
            try:
                check_name(cand, "name")
            except ApiError:
                continue
            out.append(cand)
        if len(out) == 3:
            break
    return out


def create_club(conn: Connection, account_id: UUID, name: str, city: str,
                country: str | None = None, manager_name: str | None = None) -> dict[str, Any]:
    lock_resources(conn, [("account", str(account_id))])
    existing = conn.execute(text("select id,name,city,version,country,manager_name from clubs where account_id=:a"),
                            {"a": account_id}).one_or_none()
    if existing is not None:  # retry-safe: same club, funds already posted once
        return {"id": existing.id, "name": existing.name, "city": existing.city,
                "version": existing.version, "country": existing.country,
                "manager_name": existing.manager_name}
    if country is not None and not countries.valid(country):
        raise ApiError(422, Reason.INVALID, "Choose a country from the list.")
    name = check_shape(name, "name")
    city = check_shape(city, "city")
    check_name(name, "name")
    check_name(city, "city")
    if manager_name is not None:
        manager_name = check_shape(manager_name, "manager_name")
        check_name(manager_name, "manager_name")
    norm = normalize(name)
    skel = skeleton(name)
    lock_resources(conn, [("clubname", skel)])  # two sign-ups racing for one name serialise here
    _ensure_free(conn, norm, skel)
    club = conn.execute(
        text("insert into clubs (account_id,name,name_normalized,name_skeleton,city,country,manager_name) "
             "values (:a,:n,:nn,:sk,:c,:k,:m) returning id,name,city,version,country,manager_name"),
        {"a": account_id, "n": name, "nn": norm, "sk": skel, "c": city, "k": country, "m": manager_name}).one()
    accts = ensure_club_accounts(conn, club.id)
    for cur, amount in (("purse", WELCOME_PURSE), ("coins", WELCOME_COINS)):
        mint = system_account(conn, "mint", cur, "mint")
        post(conn, business_key=f"welcome:{club.id}:{cur}", currency=cur, source="welcome",
             reason="welcome", actor="system", ref=str(club.id),
             entries=[Entry(mint, -amount), Entry(accts[(cur, "available")], amount)])
    create_starter_roster(conn, club.id, country)
    conn.execute(text("update accounts set status='active', version=version+1, updated_at=now() "
                      "where id=:a and status='onboarding'"), {"a": account_id})
    if country in COUNTRY_CURRENCY:  # region-v1: the country picked at sign-up; its currency unless one was already chosen
        conn.execute(text("update accounts set country=:co, currency=coalesce(currency, :cu), version=version+1, "
                          "updated_at=now() where id=:a"),
                     {"a": account_id, "co": country, "cu": COUNTRY_CURRENCY[country]})
    return {"id": club.id, "name": club.name, "city": club.city, "version": club.version,
            "country": club.country, "manager_name": club.manager_name}


def rename_after_moderation(conn: Connection, club: UUID, name: str) -> dict[str, Any]:
    """The owner picks a new name once after a moderator renamed the club. The same shape, word filter and
    uniqueness rules as sign-up apply. Without a pending moderator rename there is nothing to do (409)."""
    row = conn.execute(text("select rename_allowed from clubs where id=:c for update"), {"c": club}).one()
    if not row.rename_allowed:
        raise ApiError(409, Reason.INVALID, "Your club name can't be changed right now.", details={"field": "name"})
    name = check_shape(name, "name")
    check_name(name, "name")
    norm, skel = normalize(name), skeleton(name)
    lock_resources(conn, [("clubname", skel)])
    _ensure_free(conn, norm, skel)
    r = conn.execute(text("update clubs set name=:n, name_normalized=:nn, name_skeleton=:sk, rename_allowed=false, "
                          "version=version+1, updated_at=now() where id=:c returning id, name, city, version, "
                          "rename_allowed"), {"n": name, "nn": norm, "sk": skel, "c": club}).one()
    return dict(r._mapping)
