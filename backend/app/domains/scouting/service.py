"""Young-talent scouting (flag scouting, default off).

Each club gets at most one offer per 28-day cycle (counted from club creation on the DATABASE clock),
created lazily the first time the club asks. The offered youth's current skills are shown exactly; the
potential is shown only as a fixed-width range whose position around the true ceiling is random, and the
ceiling itself never leaves the server. There is no reroll and no paid reveal: declining or letting the
offer expire costs nothing and does not bring another offer this cycle. Accepting burns Purse through the
ledger (source 'scout') and creates the player on the club's roster. Supply is bounded at one player per
club per cycle and is a new faucet of players plus a Purse sink, so the flag stays off until the
simulation report is approved (CLAUDE.md rule amendment c). Price and ranges are policy, not client input."""
import json
import secrets
from dataclasses import dataclass
from random import Random
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources
from app.domains.players.starter import ATTRS, MAX_ROSTER
from app.domains.wallet.ledger import Entry, ensure_club_accounts, post, system_account
from app.engine.v3 import engine as v3


@dataclass(frozen=True)
class Policy:
    version: str
    price_lakh: int
    cycle_days: int
    expiry_days: int
    range_width: int


POLICY = Policy(version="scout-v1", price_lakh=150, cycle_days=28, expiry_days=7, range_width=10)


def _require(conn: Connection) -> None:
    on = conn.execute(text("select coalesce((select enabled from feature_flags where name='scouting'), false)")
                      ).scalar_one()
    if not on:
        raise ApiError(404, Reason.NOT_FOUND, "Not available.")


def _generate(seed: int) -> dict[str, Any]:
    """A 17-20 year old with a modest current rating and a hidden ceiling. Uses the V3 player builder so
    skills stay on the same scale as every other player; the rating is then shifted down to youth level."""
    r = Random(seed)
    role = r.choice(list(dict.fromkeys(v3.ROLES)))
    p: dict[str, Any] = v3.make_player(f"scout-{seed}", role, seed)  # type: ignore[no-untyped-call]
    rating = r.randint(50, 62)
    shift = p["rating"] - rating
    for a in (*ATTRS, "composure"):
        p[a] = max(1, min(99, p[a] - shift))
    p["rating"], p["age"], p["form"] = rating, r.randint(17, 20), 0
    p["retire_age"] = r.randint(35, 41)
    ceiling = min(90, rating + r.randint(14, 28))
    p["potential"] = ceiling
    return p


def _cycle(conn: Connection, club_id: UUID) -> tuple[int, int]:
    r = conn.execute(text(
        "select floor(extract(epoch from now() - created_at) / (:d * 86400))::int as n, "
        "ceil((:d * 86400) - mod(extract(epoch from now() - created_at)::numeric, :d * 86400))::int as left_s "
        "from clubs where id=:c"), {"d": POLICY.cycle_days, "c": club_id}).one()
    return int(r.n), int(r.left_s)


def _view(conn: Connection, row: Any, cycle_left: int) -> dict[str, Any]:
    left = int(conn.execute(text("select greatest(0, extract(epoch from :e - now()))::int"),
                            {"e": row.expires_at}).scalar_one())
    status = row.status
    if status == "offered" and left == 0:
        status = "expired"
    pr = row.prospect
    return {"id": str(row.id), "status": status, "name": pr["name"], "role": pr["role"], "age": pr["age"],
            "rating": pr["rating"], "batting": pr["batting"], "bowling": pr["bowling"],
            "fielding": pr["fielding"], "potential_low": row.potential_low, "potential_high": row.potential_high,
            "price_lakh": row.price_lakh, "policy_version": row.policy_version,
            "expires_in_seconds": left, "next_cycle_in_seconds": cycle_left}


def current(conn: Connection, club_id: UUID) -> dict[str, Any]:
    _require(conn)
    lock_resources(conn, [("scout", str(club_id))])
    n, cycle_left = _cycle(conn, club_id)
    row = conn.execute(text("select * from scout_offers where club_id=:c and cycle_no=:n"),
                       {"c": club_id, "n": n}).one_or_none()
    if row is None:
        rng = Random(secrets.randbits(63))
        p = _generate(rng.getrandbits(63))
        lo = p["potential"] - rng.randint(2, POLICY.range_width - 2)
        lo = max(p["rating"], lo)
        row = conn.execute(text(
            "insert into scout_offers (club_id,cycle_no,policy_version,price_lakh,potential_low,potential_high,"
            "prospect,expires_at) values (:c,:n,:v,:p,:lo,:hi,cast(:pr as jsonb),"
            "now() + make_interval(days => :e)) returning *"),
            {"c": club_id, "n": n, "v": POLICY.version, "p": POLICY.price_lakh, "lo": lo,
             "hi": lo + POLICY.range_width, "pr": json.dumps(p), "e": POLICY.expiry_days}).one()
    return {"offer": _view(conn, row, cycle_left)}


def _mine(conn: Connection, club_id: UUID, offer_id: UUID) -> Any:
    row = conn.execute(text("select * from scout_offers where id=:i and club_id=:c for update"),
                       {"i": offer_id, "c": club_id}).one_or_none()
    if row is None:
        raise ApiError(404, Reason.NOT_FOUND, "No such offer.")
    return row


def _check_open(conn: Connection, row: Any) -> None:
    if row.status != "offered":
        raise ApiError(409, Reason.SCOUT_CLOSED, "This offer has already been answered.")
    if conn.execute(text("select :e <= now()"), {"e": row.expires_at}).scalar_one():
        raise ApiError(409, Reason.SCOUT_EXPIRED, "This offer has expired.")


def accept(conn: Connection, club_id: UUID, offer_id: UUID) -> dict[str, Any]:
    _require(conn)
    lock_resources(conn, [("scout", str(club_id)), ("roster", str(club_id))])
    row = _mine(conn, club_id, offer_id)
    _check_open(conn, row)
    owned = conn.execute(text("select count(*) from players where club_id=:c and status='owned'"),
                         {"c": club_id}).scalar_one()
    if owned >= MAX_ROSTER:
        raise ApiError(409, Reason.NO_SLOT, "Your squad is full. Release or sell a player first.")
    tx = None
    if row.price_lakh > 0:
        accts = ensure_club_accounts(conn, club_id)
        sink = system_account(conn, "scout_sink", "purse", "burn")
        tx, _ = post(conn, business_key=f"scout:{offer_id}", currency="purse", source="scout",
                     reason="scout signing", actor="club", ref=str(offer_id),
                     entries=[Entry(accts[("purse", "available")], -row.price_lakh),
                              Entry(sink, row.price_lakh)], metadata={"policy": row.policy_version})
    p = row.prospect
    pid = conn.execute(text(
        "insert into players (status,club_id,name,role,batting,bowling,fielding,pace_handling,spin_handling,"
        "power,accuracy,composure,form,rating,potential,age,retire_age) values ('owned',:club,:name,:role,"
        ":batting,:bowling,:fielding,:pace_handling,:spin_handling,:power,:accuracy,:composure,:form,:rating,"
        ":potential,:age,:retire_age) returning id"),
        {"club": club_id, **{k: p[k] for k in ("name", "role", "form", "rating", "potential", "age",
                                                  "retire_age", "composure", *ATTRS)}}).scalar_one()
    conn.execute(text("insert into player_history (player_id,club_id,to_status,reason) "
                      "values (:p,:c,'owned','scout_sign')"), {"p": pid, "c": club_id})
    conn.execute(text("update scout_offers set status='accepted', player_id=:p, journal_tx_id=:t, "
                      "responded_at=now() where id=:i"), {"p": pid, "t": tx, "i": offer_id})
    return {"offer_id": str(offer_id), "player_id": str(pid), "price_lakh": row.price_lakh}


def decline(conn: Connection, club_id: UUID, offer_id: UUID) -> dict[str, Any]:
    _require(conn)
    lock_resources(conn, [("scout", str(club_id))])
    row = _mine(conn, club_id, offer_id)
    _check_open(conn, row)
    conn.execute(text("update scout_offers set status='declined', responded_at=now() where id=:i"),
                 {"i": offer_id})
    return {"offer_id": str(offer_id), "status": "declined"}
