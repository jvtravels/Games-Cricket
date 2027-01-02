"""Market discovery: filtered and sorted search, watchlist, saved searches and "ending soon" notices.

Read-side only: nothing here moves purse or players. Every projection goes through auctions._project,
so the same privacy rules hold (never other bidders' maxima, the leader's identity or escrow). A club's
watches and saved searches are private to it. Criteria arrive already validated (contracts.market)."""
import base64
import json
from collections import Counter
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, Engine, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources, run_in_transaction
from app.domains.market.auctions import _AUCTION_SELECT, _project, followers, notify
from app.engine.v3 import engine as v3

MAX_WATCHES = 100
MAX_SAVED = 10
ENDING_SOON_S = 3600  # the "ending soon" filter: closes within the hour
ENDING_NOTICE_S = 600  # the one-time notice to bidders and watchers: 10 minutes before the close
WATCH_KEEP_DAYS = 7  # ended auctions stay on the watchlist this long so the final outcome is visible
MAX_OFFSET = 500
# Bowling-type groups for the "any pace" / "any spin" filter (players.bowl_style, migration 0037).
PACE_STYLES = ("right_arm_fast", "left_arm_fast", "right_arm_medium")
SPIN_STYLES = ("off_spin", "leg_spin", "left_arm_orthodox", "left_arm_wrist")

# The starter squad the frozen engine deals every club; a role counts as "needed" while the club has
# fewer of it than this template. A search aid only: the engine never reads it.
ROLE_TEMPLATE: Counter[str] = Counter(v3.ROLES)

_ATTR_MIN = ("batting", "bowling", "fielding", "power", "accuracy", "composure", "pace_handling",
             "spin_handling")
_SORTS = {
    "ending": "a.end_at, a.id",
    "price_asc": "a.current_price_lakh, a.end_at, a.id",
    "rating_desc": "p.rating desc, a.end_at, a.id",
    "potential_desc": "p.potential desc, p.rating desc, a.end_at, a.id",
    "age_asc": "p.age, p.potential desc, a.end_at, a.id",
    "fit": "coalesce(array_position(cast(:needs as text[]), p.role), 99), p.rating desc, a.end_at, a.id",
    "recent": "a.created_at desc, a.id",
}


def role_needs(conn: Connection, club: UUID) -> list[str]:
    """Roles this club is short of, most needed first. Players it is currently winning count as held."""
    have = Counter({r.role: int(r.n) for r in conn.execute(text(
        "select role, count(*) as n from (select role from players where club_id=:c and status='owned' "
        "union all select p.role from reservations r join auctions a on a.id=r.auction_id "
        "join players p on p.id=a.player_id where r.club_id=:c and r.status='active' and a.status='open') x "
        "group by role"), {"c": club})})
    short = [(ROLE_TEMPLATE[r] - have[r], i, r) for i, r in enumerate(ROLE_TEMPLATE) if have[r] < ROLE_TEMPLATE[r]]
    return [r for _, _, r in sorted(short, key=lambda t: (-t[0], t[1]))]


def _where(crit: dict[str, Any], me: UUID, needs: list[str]) -> tuple[list[str], dict[str, Any]]:
    where = ["a.status='open'", "a.end_at > now()"]
    args: dict[str, Any] = {"me": me}
    if needs or crit.get("fit"):
        args["needs"] = needs
    simple = {"role": "p.role = :role", "age_min": "p.age >= :age_min", "age_max": "p.age <= :age_max",
              "rating_min": "p.rating >= :rating_min", "rating_max": "p.rating <= :rating_max",
              "potential_min": "p.potential >= :potential_min", "potential_max": "p.potential <= :potential_max",
              "price_min": "a.current_price_lakh >= :price_min", "price_max": "a.current_price_lakh <= :price_max"}
    simple.update({f"{k}_min": f"p.{k} >= :{k}_min" for k in _ATTR_MIN})
    for key, clause in simple.items():
        if crit.get(key) is not None:
            where.append(clause)
            args[key] = crit[key]
    status = crit.get("status") or "all"
    if status == "ending_soon":
        where.append(f"a.end_at <= now() + interval '{ENDING_SOON_S} seconds'")
    elif status == "watched":
        where.append("w.club_id is not null")
    elif status == "leading":
        where.append("a.leading_club_id = :me")
    source = crit.get("source") or "all"
    if source == "peer":
        where.append("a.seller_club_id is not null")
    elif source == "system":
        where.append("a.seller_club_id is null")
    if crit.get("bat_hand"):
        where.append("p.bat_hand = :bat_hand")
        args["bat_hand"] = crit["bat_hand"]
    style = crit.get("bowl_style")
    if style in ("pace", "spin"):
        where.append("p.bowl_style = any(cast(:bowl_styles as text[]))")
        args["bowl_styles"] = list(PACE_STYLES if style == "pace" else SPIN_STYLES)
    elif style:
        where.append("p.bowl_style = :bowl_style")
        args["bowl_style"] = style
    if crit.get("fit"):
        where.append("p.role = any(cast(:needs as text[]))")
    return where, args


def _enc(obj: Any) -> str:
    return base64.urlsafe_b64encode(json.dumps(obj).encode()).decode()


def _dec(cursor: str) -> Any:
    try:
        return json.loads(base64.urlsafe_b64decode(cursor.encode()))
    except Exception as exc:
        raise ApiError(422, Reason.INVALID, "Invalid cursor.") from exc


def search(conn: Connection, me: UUID, crit: dict[str, Any], *, limit: int,
           cursor: str | None) -> tuple[list[dict[str, Any]], str | None, list[str] | None]:
    """One page of open auctions. The default sort pages by (end_at, id) so a live list never repeats
    a row; other sorts page by position (a listing may shift by one between pages, never leak)."""
    limit = max(1, min(limit, 50))
    sort = crit.get("sort") or "ending"
    if sort not in _SORTS:
        raise ApiError(422, Reason.INVALID, "Unknown sort.")
    needs = role_needs(conn, me) if crit.get("fit") or sort == "fit" else []
    where, args = _where(crit, me, needs)
    if sort == "fit":
        args["needs"] = needs
    offset = 0
    if cursor:
        cur = _dec(cursor)
        if sort == "ending" and isinstance(cur, list) and len(cur) == 2:
            try:
                UUID(str(cur[1]))
            except ValueError as exc:
                raise ApiError(422, Reason.INVALID, "Invalid cursor.") from exc
            where.append("(a.end_at, a.id) > (cast(:ce as timestamptz), cast(:ci as uuid))")
            args["ce"], args["ci"] = str(cur[0]), str(cur[1])
        elif sort != "ending" and isinstance(cur, dict) and isinstance(cur.get("o"), int):
            offset = cur["o"]
            if not 0 <= offset <= MAX_OFFSET:
                raise ApiError(422, Reason.INVALID, "Invalid cursor.")
        else:
            raise ApiError(422, Reason.INVALID, "Invalid cursor.")
    args.update(lim=limit + 1, off=offset)
    rows = conn.execute(text(_AUCTION_SELECT + " where " + " and ".join(where) + " order by " + _SORTS[sort] +
                             " limit :lim offset :off"), args).all()
    page = rows[:limit]
    nxt = None
    if len(rows) > limit:
        if sort == "ending":
            nxt = _enc([page[-1].end_at.isoformat(), str(page[-1].id)])
        elif offset + limit <= MAX_OFFSET:
            nxt = _enc({"o": offset + limit})
    used_fit = bool(crit.get("fit")) or sort == "fit"
    return [_project(r, me) for r in page], nxt, (needs if used_fit else None)


def _count(conn: Connection, me: UUID, crit: dict[str, Any], since: Any = None) -> int:
    needs = role_needs(conn, me) if crit.get("fit") else []
    where, args = _where(crit, me, needs)
    if since is not None:
        where.append("a.created_at > :since")
        args["since"] = since
    return int(conn.execute(text(
        "select count(*) from auctions a join players p on p.id=a.player_id left join auction_watches w "
        "on w.auction_id=a.id and w.club_id=:me where " + " and ".join(where)), args).scalar_one())


# ---------- watchlist ----------

def watch(conn: Connection, me: UUID, auction_id: UUID, ending_alert: bool = True) -> dict[str, Any]:
    """Watch an auction, or change the reminder on one already watched (the same PUT, never a second row)."""
    lock_resources(conn, [("club", str(me))])  # serialises this club's cap check; no auction lock taken
    a = conn.execute(text("select status, (now() >= end_at) as ended from auctions where id=:a"),
                     {"a": auction_id}).one_or_none()
    if a is None:
        raise ApiError(404, Reason.NOT_FOUND, "Auction not found.")
    out = {"auction_id": auction_id, "watched": True, "ending_alert": ending_alert}
    if conn.execute(text("update auction_watches set ending_alert=:e where club_id=:c and auction_id=:a "
                         "returning 1"), {"c": me, "a": auction_id, "e": ending_alert}).first():
        return out
    if a.status != "open" or a.ended:
        raise ApiError(409, Reason.AUCTION_CLOSED, "This auction has closed.")
    n = conn.execute(text("select count(*) from auction_watches where club_id=:c"), {"c": me}).scalar_one()
    if n >= MAX_WATCHES:
        raise ApiError(422, Reason.INVALID, f"Your watchlist is full ({MAX_WATCHES}). Remove one first.",
                       details={"limit": MAX_WATCHES})
    conn.execute(text("insert into auction_watches (club_id, auction_id, ending_alert) values (:c,:a,:e) "
                      "on conflict do nothing"), {"c": me, "a": auction_id, "e": ending_alert})
    return out


def unwatch(conn: Connection, me: UUID, auction_id: UUID) -> dict[str, Any]:
    conn.execute(text("delete from auction_watches where club_id=:c and auction_id=:a"),
                 {"c": me, "a": auction_id})
    return {"auction_id": auction_id, "watched": False, "ending_alert": False}


def watchlist(conn: Connection, me: UUID) -> list[dict[str, Any]]:
    """Open watched auctions soonest first, then recently ended ones with their final outcome."""
    rows = conn.execute(text(
        _AUCTION_SELECT + " where w.club_id is not null and (a.status='open' or a.updated_at > now() - "
        f"interval '{WATCH_KEEP_DAYS} days') order by (a.status='open' and a.end_at > now()) desc, "
        "case when a.status='open' and a.end_at > now() then a.end_at end, a.end_at desc, a.id "
        f"limit {MAX_WATCHES}"), {"me": me}).all()
    alerts = {r.auction_id: r.ending_alert for r in conn.execute(text(
        "select auction_id, ending_alert from auction_watches where club_id=:c"), {"c": me})}
    return [{**_project(r, me), "ending_alert": alerts.get(r.id, True)} for r in rows]


# ---------- saved searches ----------

def _saved_out(conn: Connection, me: UUID, r: Any) -> dict[str, Any]:
    crit = dict(r.criteria)
    return {"id": r.id, "name": r.name, "criteria": crit, "created_at": r.created_at,
            "last_seen_at": r.last_seen_at, "match_count": _count(conn, me, crit),
            "new_count": _count(conn, me, crit, since=r.last_seen_at)}


def saved_searches(conn: Connection, me: UUID) -> list[dict[str, Any]]:
    rows = conn.execute(text("select * from saved_searches where club_id=:c order by created_at, id"),
                        {"c": me}).all()
    return [_saved_out(conn, me, r) for r in rows]


def save_search(conn: Connection, me: UUID, name: str, crit: dict[str, Any]) -> dict[str, Any]:
    lock_resources(conn, [("club", str(me))])
    name = " ".join(name.split())
    if not name:
        raise ApiError(422, Reason.INVALID, "Give the search a name.")
    if conn.execute(text("select 1 from saved_searches where club_id=:c and lower(name)=lower(:n)"),
                    {"c": me, "n": name}).first():
        raise ApiError(422, Reason.INVALID, "You already have a saved search with this name.")
    n = conn.execute(text("select count(*) from saved_searches where club_id=:c"), {"c": me}).scalar_one()
    if n >= MAX_SAVED:
        raise ApiError(422, Reason.INVALID, f"You can keep up to {MAX_SAVED} saved searches. Delete one first.",
                       details={"limit": MAX_SAVED})
    r = conn.execute(text("insert into saved_searches (club_id, name, criteria) values (:c,:n,cast(:q as jsonb)) "
                          "returning *"), {"c": me, "n": name, "q": json.dumps(crit)}).one()
    return _saved_out(conn, me, r)


def delete_search(conn: Connection, me: UUID, search_id: UUID) -> list[dict[str, Any]]:
    gone = conn.execute(text("delete from saved_searches where id=:i and club_id=:c returning id"),
                        {"i": search_id, "c": me}).first()
    if gone is None:
        raise ApiError(404, Reason.NOT_FOUND, "Saved search not found.")
    return saved_searches(conn, me)


def mark_seen(conn: Connection, me: UUID, search_id: UUID) -> dict[str, Any]:
    r = conn.execute(text("update saved_searches set last_seen_at=now() where id=:i and club_id=:c returning *"),
                     {"i": search_id, "c": me}).one_or_none()
    if r is None:
        raise ApiError(404, Reason.NOT_FOUND, "Saved search not found.")
    return _saved_out(conn, me, r)


# ---------- timed notices (worker) ----------

def notify_ending(engine: Engine, limit: int = 200) -> int:
    """Once per auction, about 10 minutes before it closes, tell its bidders and watchers. The marker
    column and `skip locked` make it safe to run from any number of workers; a crash before commit
    simply sends it on the next sweep (at least once, deduped by the marker)."""
    def work(c: Connection) -> int:
        ids = [(r.id, r.end_at) for r in c.execute(text(
            "update auctions set ending_notice_sent_at=now() where id in (select id from auctions where "
            "status='open' and ending_notice_sent_at is null and end_at > now() and "
            "end_at <= now() + make_interval(secs => :w) order by end_at limit :n for update skip locked) "
            "returning id, end_at"), {"w": ENDING_NOTICE_S, "n": limit})]
        for aid, end_at in sorted(ids, key=lambda r: str(r[0])):
            # A watch with the reminder switched off mutes it for that club, even if the club also bid.
            muted = {r.club_id for r in c.execute(text(
                "select club_id from auction_watches where auction_id=:a and not ending_alert"), {"a": aid})}
            notify(c, [f for f in followers(c, aid) if f not in muted], "auction.ending", aid, end_at=end_at.isoformat())
        return len(ids)
    return int(run_in_transaction(engine, work))


def prune_watches(engine: Engine) -> int:
    """Drop watches on auctions that ended more than WATCH_KEEP_DAYS ago, so the cap counts live interest."""
    return int(run_in_transaction(engine, lambda c: c.execute(text(
        "delete from auction_watches w using auctions a where a.id=w.auction_id and a.status<>'open' "
        f"and a.updated_at < now() - interval '{WATCH_KEEP_DAYS} days'")).rowcount))
