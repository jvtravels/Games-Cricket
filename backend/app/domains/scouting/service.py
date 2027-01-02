"""Weekly scouting trips (policy scout-v3, flag `scouting`, default off).

Once per week (one worldwide week: Monday 00:00 UTC, always on the DATABASE clock; scout-v3, was Asia/Kolkata in
scout-v2) a club sends its scout
with criteria it chooses: role, home region, batting hand, bowling type and focus (ready now or raw talent).
Every criterion is optional. The trip costs Coins, burned through the ledger, and finds three young
prospects (17 to 20) that match. The club may sign at most ONE of the three for a Purse price, also burned
through the ledger; the database allows only one signing per trip. Unsigned prospects lapse when the week
ends. There is no paid reveal: the club sees exact current skills and a fixed-width potential range placed
at a random offset around the private ceiling, which never leaves the server.

Criteria narrow WHO is found, never HOW GOOD: rating and ceiling ranges are the same whatever the role,
region, hand or bowling type. Focus trades current rating against ceiling ("ready now" is higher today,
"raw talent" has a higher ceiling); the expected ceiling is about the same either way.

One extra trip per week can be unlocked by watching a rewarded video (founder decision 2027-01-01). Only
the ad network's verified callback unlocks it (app.domains.ads.rewards, currency 'scout_trip'); the client
never grants anything. That path also needs the `ads_rewarded` flag, which stays off. The extra trip is
free and still allows at most one signing.

Prices are versioned policy, not client input. Scouting adds players and adds a Coin sink and a Purse
sink, so the flag stays off until a simulation report for scout-v2 is approved (rule amendment c). scout-v3 changes
only the week boundary (UTC instead of India time); fee, price, prospects and one trip a week are unchanged, so the
scout-v2 simulation report still describes its economy."""
import hashlib
import json
import secrets
import uuid
from dataclasses import dataclass
from random import Random
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources
from app.domains.ads import rewards as ads
from app.domains.players.profile import BOWL_LABEL, REGIONS, _pick
from app.domains.players.starter import ATTRS, MAX_ROSTER
from app.domains.squad import overseas
from app.domains.wallet.ledger import Entry, ensure_club_accounts, post, system_account
from app.engine.v3 import engine as v3


@dataclass(frozen=True)
class Policy:
    version: str
    fee_coins: int  # per weekly trip; the ad-unlocked extra trip is free
    sign_price_lakh: int  # signing one prospect
    prospects: int
    range_width: int
    ad_trips_per_week: int


POLICY = Policy(version="scout-v3", fee_coins=20, sign_price_lakh=100, prospects=3, range_width=10,
                ad_trips_per_week=1)

ROLES = tuple(dict.fromkeys(v3.ROLES))
# Which bowling types each role can have. Mirrors the generated column players.bowl_style (migration 0037).
STYLES_BY_ROLE = {
    "Fast bowler": ("left_arm_fast", "right_arm_fast", "right_arm_medium"),
    "Spinner": ("off_spin", "leg_spin", "left_arm_orthodox", "left_arm_wrist"),
    "All-rounder": ("right_arm_medium", "right_arm_fast", "off_spin", "left_arm_orthodox", "leg_spin"),
}
HANDS = {"left": "Left-handed", "right": "Right-handed"}
# focus -> (label, note, rating range, ceiling gain range). Mean ceiling: any ~77, ready ~76, raw ~77.
FOCUS: dict[str | None, tuple[str, str, tuple[int, int], tuple[int, int]]] = {
    None: ("Any", "A mix of both.", (50, 62), (14, 28)),
    "ready": ("Ready now", "Higher rating today, less room to grow.", (56, 62), (12, 22)),
    "raw": ("Raw talent", "Lower rating today, more room to grow.", (50, 55), (18, 30)),
}
CEILING_CAP = 90
KEYS = ("role", "region", "batting_hand", "bowling_style", "focus")


def _require(conn: Connection) -> None:
    on = conn.execute(text("select coalesce((select enabled from feature_flags where name='scouting'), false)")
                      ).scalar_one()
    if not on:
        raise ApiError(404, Reason.NOT_FOUND, "Not available.")


def options() -> dict[str, Any]:
    return {
        "roles": list(ROLES),
        "regions": list(REGIONS),
        "batting_hands": [{"value": k, "label": v} for k, v in HANDS.items()],
        "bowling_styles": [{"value": k, "label": BOWL_LABEL[k],
                            "roles": [r for r, s in STYLES_BY_ROLE.items() if k in s]} for k in BOWL_LABEL],
        "focus": [{"value": k, "label": v[0], "note": v[1]} for k, v in FOCUS.items() if k],
    }


def clean_criteria(raw: dict[str, Any]) -> dict[str, str | None]:
    """Only known keys and known values; blank means 'any'. A bowling type must suit the chosen role."""
    c: dict[str, str | None] = {k: (raw.get(k) or None) for k in KEYS}
    allowed: dict[str, tuple[str, ...]] = {"role": ROLES, "region": tuple(REGIONS), "batting_hand": tuple(HANDS),
                                           "bowling_style": tuple(BOWL_LABEL), "focus": ("ready", "raw")}
    for k, vals in allowed.items():
        if c[k] is not None and c[k] not in vals:
            raise ApiError(422, Reason.INVALID, f"Unknown {k.replace('_', ' ')}.")
    role, style = c["role"], c["bowling_style"]
    if style and role and style not in STYLES_BY_ROLE.get(role, ()):
        raise ApiError(422, Reason.INVALID, f"A {role.lower()} does not bowl {BOWL_LABEL[style].lower()}. "
                       "Pick another bowling type or role.")
    return c


def _digest(pid: UUID) -> bytes:
    return hashlib.md5(str(pid).encode()).digest()  # same rule as migration 0037; not security


def _hand(pid: UUID) -> str:
    return "left" if _digest(pid)[0] < 72 else "right"


def _style(pid: UUID, role: str) -> str | None:
    b = _digest(pid)[1]
    if role == "Fast bowler":
        return "left_arm_fast" if b < 64 else "right_arm_fast" if b < 200 else "right_arm_medium"
    if role == "Spinner":
        return "off_spin" if b < 90 else "leg_spin" if b < 170 else "left_arm_orthodox" if b < 235 else "left_arm_wrist"
    if role == "All-rounder":
        return ("right_arm_medium" if b < 90 else "right_arm_fast" if b < 130 else "off_spin" if b < 190
                else "left_arm_orthodox" if b < 225 else "leg_spin")
    return None


def _matches(pid: UUID, role: str, c: dict[str, str | None]) -> bool:
    return ((c["batting_hand"] is None or _hand(pid) == c["batting_hand"])
            and (c["bowling_style"] is None or _style(pid, role) == c["bowling_style"])
            and (c["region"] is None or _pick(pid, "region", REGIONS) == c["region"]))


def _role(r: Random, c: dict[str, str | None]) -> str:
    if c["role"]:
        return c["role"]
    style = c["bowling_style"]
    pool = [x for x in v3.ROLES if style is None or style in STYLES_BY_ROLE.get(x, ())]
    return str(r.choice(pool))


def generate(r: Random, c: dict[str, str | None]) -> tuple[UUID, dict[str, Any]]:
    """One prospect that meets the criteria. The id comes first because batting hand, bowling type and
    region are derived from it; ids are drawn until one matches (worst case about 1 in 500 draws)."""
    role = _role(r, c)
    for _ in range(100_000):
        pid = uuid.UUID(int=r.getrandbits(128), version=4)
        if _matches(pid, role, c):
            break
    else:  # pragma: no cover - practically unreachable
        raise ApiError(503, Reason.RETRYABLE, "The scout could not finish. Try again.", retryable=True)
    seed = r.getrandbits(63)
    p: dict[str, Any] = v3.make_player(f"scout-{seed}", role, seed)  # type: ignore[no-untyped-call]
    _, _, (lo, hi), (glo, ghi) = FOCUS[c["focus"]]
    rating = r.randint(lo, hi)
    shift = p["rating"] - rating
    for a in (*ATTRS, "composure"):
        p[a] = max(1, min(99, p[a] - shift))
    p["rating"], p["age"], p["form"] = rating, r.randint(17, 20), 0
    p["retire_age"] = r.randint(35, 41)
    p["potential"] = min(CEILING_CAP, rating + r.randint(glo, ghi))
    p["id"] = str(pid)
    return pid, p


def _week(conn: Connection) -> Any:
    return conn.execute(text(
        "select w::date as start, (w + interval '7 days') at time zone 'UTC' as ends, "
        "greatest(0, ceil(extract(epoch from ((w + interval '7 days') at time zone 'UTC') - now())))::int "
        "as left_s from (select date_trunc('week', now() at time zone 'UTC') as w) x")).one()


def _criteria_view(c: dict[str, Any]) -> dict[str, Any]:
    labels = [c.get("role"), c.get("region"), HANDS.get(c.get("batting_hand") or ""),
              BOWL_LABEL.get(c.get("bowling_style") or ""), FOCUS[c["focus"]][0] if c.get("focus") else None]
    return {**{k: c.get(k) for k in KEYS}, "labels": [x for x in labels if x]}


def _trip_view(conn: Connection, t: Any) -> dict[str, Any]:
    left = int(conn.execute(text("select greatest(0, ceil(extract(epoch from cast(:e as timestamptz) - now())))::int"),
                            {"e": t.expires_at}).scalar_one())
    rows = conn.execute(text("select * from scout_prospects where trip_id=:t order by slot"), {"t": t.id}).all()
    signed = next((r.id for r in rows if r.player_id is not None), None)
    out = []
    for r in rows:
        pr = r.prospect
        pid = UUID(str(r.id))
        out.append({"id": str(r.id), "slot": r.slot, "name": pr["name"], "role": pr["role"], "age": pr["age"],
                    "rating": pr["rating"], "batting": pr["batting"], "bowling": pr["bowling"],
                    "fielding": pr["fielding"], "batting_hand": HANDS[_hand(pid)],
                    "bowling_style": BOWL_LABEL.get(_style(pid, pr["role"]) or ""),
                    "region": _pick(pid, "region", REGIONS),
                    "potential_low": r.potential_low, "potential_high": r.potential_high,
                    "signed": r.player_id is not None})
    return {"id": str(t.id), "kind": t.kind, "criteria": _criteria_view(t.criteria), "fee_coins": t.fee_coins,
            "sign_price_lakh": t.sign_price_lakh, "policy_version": t.policy_version,
            "expires_in_seconds": left, "open": left > 0 and signed is None,
            "signed_prospect_id": str(signed) if signed else None, "prospects": out}


def ad_unlock(conn: Connection, club_id: UUID, week_start: Any = None) -> Any:
    """A verified scouting video from this week that has not been used for a trip yet, if any."""
    if week_start is None:
        week_start = _week(conn).start
    return conn.execute(text(
        "select o.id from ad_offers o where o.club_id=:c and o.currency='scout_trip' and o.status='granted' "
        "and o.granted_at >= (cast(:w as date)::timestamp at time zone 'UTC') "
        "and not exists (select 1 from scout_trips t where t.ad_offer_id=o.id) order by o.granted_at limit 1"),
        {"c": club_id, "w": week_start}).scalar_one_or_none()


def ad_used_this_week(conn: Connection, club_id: UUID) -> bool:
    """True once this week's one scouting video has been granted (used for a trip or not)."""
    return bool(conn.execute(text(
        "select exists (select 1 from ad_offers where club_id=:c and currency='scout_trip' and status='granted' "
        "and granted_at >= (date_trunc('week', now() at time zone 'UTC') at time zone 'UTC'))"),
        {"c": club_id}).scalar_one())


def status(conn: Connection, club_id: UUID) -> dict[str, Any]:
    _require(conn)
    w = _week(conn)
    trips = conn.execute(text("select * from scout_trips where club_id=:c and week_start=:w order by created_at"),
                         {"c": club_id, "w": w.start}).all()
    kinds = {t.kind for t in trips}
    ads_on = ads.enabled(conn)
    unlocked = ads_on and "ad" not in kinds and ad_unlock(conn, club_id, w.start) is not None
    return {"policy_version": POLICY.version, "fee_coins": POLICY.fee_coins,
            "sign_price_lakh": POLICY.sign_price_lakh, "prospects_per_trip": POLICY.prospects,
            "week_ends_in_seconds": int(w.left_s), "options": options(),
            "weekly_trip_available": "weekly" not in kinds,
            "extra_trip": {"enabled": ads_on, "used": "ad" in kinds, "unlocked": unlocked,
                           "can_watch": ads_on and "ad" not in kinds and not unlocked
                           and not ad_used_this_week(conn, club_id)},
            "trips": [_trip_view(conn, t) for t in trips]}


def send(conn: Connection, club_id: UUID, kind: str, raw: dict[str, Any]) -> dict[str, Any]:
    _require(conn)
    if kind not in ("weekly", "ad"):
        raise ApiError(422, Reason.INVALID, "Unknown trip.")
    c = clean_criteria(raw)
    lock_resources(conn, [("scout", str(club_id))])
    w = _week(conn)
    if conn.execute(text("select 1 from scout_trips where club_id=:c and week_start=:w and kind=:k"),
                    {"c": club_id, "w": w.start, "k": kind}).first():
        raise ApiError(409, Reason.SCOUT_LIMIT,
                       "Your scout has already been out this week. The next trip opens on Monday."
                       if kind == "weekly" else "You have already used this week's extra trip.")
    ad_offer = None
    if kind == "ad":
        ads.require_enabled(conn)
        ad_offer = ad_unlock(conn, club_id, w.start)
        if ad_offer is None:
            raise ApiError(409, Reason.SCOUT_LIMIT, "Watch the video first to unlock the extra trip.")
    fee = POLICY.fee_coins if kind == "weekly" else 0
    trip_id = uuid.uuid4()
    tx = None
    if fee > 0:
        accts = ensure_club_accounts(conn, club_id)
        sink = system_account(conn, "scout_fee_sink", "coins", "burn")
        tx, _ = post(conn, business_key=f"scout_trip:{club_id}:{w.start}:weekly", currency="coins",
                     source="scout", reason="scout trip", actor="club", ref=str(trip_id),
                     entries=[Entry(accts[("coins", "available")], -fee), Entry(sink, fee)],
                     metadata={"policy": POLICY.version})
    t = conn.execute(text(
        "insert into scout_trips (id,club_id,week_start,kind,policy_version,criteria,fee_coins,sign_price_lakh,"
        "journal_tx_id,ad_offer_id,expires_at) values (:i,:c,:w,:k,:v,cast(:cr as jsonb),:f,:p,:tx,:ad,:e) "
        "returning *"),
        {"i": trip_id, "c": club_id, "w": w.start, "k": kind, "v": POLICY.version, "cr": json.dumps(c), "f": fee,
         "p": POLICY.sign_price_lakh, "tx": tx, "ad": ad_offer, "e": w.ends}).one()
    rng = Random(secrets.randbits(63))
    for slot in range(1, POLICY.prospects + 1):
        pid, p = generate(rng, c)
        lo = max(p["rating"], p["potential"] - rng.randint(2, POLICY.range_width - 2))
        conn.execute(text(
            "insert into scout_prospects (id,trip_id,slot,prospect,potential_low,potential_high) "
            "values (:i,:t,:s,cast(:p as jsonb),:lo,:hi)"),
            {"i": pid, "t": trip_id, "s": slot, "p": json.dumps(p), "lo": lo, "hi": lo + POLICY.range_width})
    return {"trip": _trip_view(conn, t)}


def sign(conn: Connection, club_id: UUID, prospect_id: UUID) -> dict[str, Any]:
    _require(conn)
    lock_resources(conn, [("scout", str(club_id)), ("roster", str(club_id))])
    row = conn.execute(text(
        "select p.*, t.sign_price_lakh, t.policy_version, t.expires_at <= now() as late from scout_prospects p "
        "join scout_trips t on t.id=p.trip_id where p.id=:i and t.club_id=:c for update of p"),
        {"i": prospect_id, "c": club_id}).one_or_none()
    if row is None:
        raise ApiError(404, Reason.NOT_FOUND, "No such prospect.")
    if conn.execute(text("select 1 from scout_prospects where trip_id=:t and player_id is not null"),
                    {"t": row.trip_id}).first():
        raise ApiError(409, Reason.SCOUT_CLOSED, "You have already signed a player from this trip.")
    if row.late:
        raise ApiError(409, Reason.SCOUT_EXPIRED, "This scouting report has ended. Send a new trip next week.")
    owned = conn.execute(text("select count(*) from players where club_id=:c and status='owned'"),
                         {"c": club_id}).scalar_one()
    if owned >= MAX_ROSTER:
        raise ApiError(409, Reason.NO_SLOT, "Your squad is full. Release or sell a player first.")
    tx = None
    if row.sign_price_lakh > 0:
        accts = ensure_club_accounts(conn, club_id)
        sink = system_account(conn, "scout_sink", "purse", "burn")
        tx, _ = post(conn, business_key=f"scout_sign:{row.trip_id}", currency="purse", source="scout",
                     reason="scout signing", actor="club", ref=str(prospect_id),
                     entries=[Entry(accts[("purse", "available")], -row.sign_price_lakh),
                              Entry(sink, row.sign_price_lakh)], metadata={"policy": row.policy_version})
    p = row.prospect
    conn.execute(text(
        "insert into players (id,status,club_id,name,role,batting,bowling,fielding,pace_handling,spin_handling,"
        "power,accuracy,composure,form,rating,potential,age,retire_age,nationality) values (:id,'owned',:club,"
        ":name,:role,:batting,:bowling,:fielding,:pace_handling,:spin_handling,:power,:accuracy,:composure,:form,"
        ":rating,:potential,:age,:retire_age,:nat)"),
        {"id": prospect_id, "club": club_id, "nat": overseas.club_country(conn, club_id), **{k: p[k] for k in ("name", "role", "form", "rating", "potential",
                                                                   "age", "retire_age", "composure", *ATTRS)}})
    conn.execute(text("insert into player_history (player_id,club_id,to_status,reason) "
                      "values (:p,:c,'owned','scout_sign')"), {"p": prospect_id, "c": club_id})
    conn.execute(text("update scout_prospects set player_id=:p, journal_tx_id=:t, signed_at=now() where id=:p"),
                 {"p": prospect_id, "t": tx})
    return {"prospect_id": str(prospect_id), "player_id": str(prospect_id), "price_lakh": row.sign_price_lakh}
