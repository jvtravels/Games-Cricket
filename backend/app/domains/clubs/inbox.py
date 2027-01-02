"""In-app inbox, read from the transactional outbox (topic `club:{id}`).

Only whitelisted kinds and payload fields are exposed: never private max bids, opponent tactics
or anything else in the raw payload. Unread = seq above the club's cursor."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason

_TEXT: dict[str, tuple[str, str]] = {
    "bid.outbid": ("You were outbid", "Another manager went above your maximum bid."),
    "bid.leading": ("You are leading", "Your bid is now the highest."),
    "auction.ending": ("Auction ending soon", "An auction you bid on or watch closes in about 10 minutes."),
    "auction.extended": ("Auction extended", "A late bid added time to an auction you follow."),
    "auction.ended": ("Auction ended", "An auction you bid on or watched has finished. See the result."),
    "auction.won": ("You won an auction", "The player has joined your squad."),
    "auction.sold": ("Your player sold", "The sale proceeds have been paid to your purse."),
    "auction.updated": ("Auction updated", "An auction you follow changed."),
    "auction.closed": ("Auction closed", "An auction you took part in has ended."),
    "auction.cancelled": ("Auction cancelled", "Your funds were released."),
    "auction.withdrawn": ("Listing withdrawn", "The seller took a player you were watching off the market."),
    "trade.offered": ("New trade offer", "A manager sent you a trade offer."),
    "trade.accepted": ("Trade accepted", "Your trade offer was accepted."),
    "trade.declined": ("Trade declined", "Your trade offer was declined."),
    "trade.expired": ("Trade expired", "A trade offer ran out of time."),
    "league.invited": ("League invitation", "A friend invited you to join their league."),
    "friend.requested": ("Friend request", "A manager wants to add you as a friend."),
    "friend.accepted": ("Friend request accepted", "You are now friends. Compare squads from the Club tab."),
    "lineup.preset_unusable": ("League line-up not used", ("A player in the line-up saved for this league has "
                               "left your squad, so your main line-up played. Update it in Squad.")),
    "lineup.auto": ("Automatic line-up used", ("Your saved line-up wasn't legal, so the best legal XI was "
                    "picked for you. Fix it in Squad.")),
    "season.full": ("Season is full", "Your league is full and will start soon."),
    "season.started": ("Season started", "Your league's fixtures are set."),
    "season.completed": ("Season finished", "Check the final standings."),
    "season.cancelled": ("Season cancelled", "Your league did not go ahead."),
    "match.result": ("Match result", "Your fixture has finished."),
    "fixture.reminder": ("Match starting soon", "Your next fixture starts within the hour. Check your line-up."),
    "support.resolved": ("Report resolved", "We looked at your report and closed it."),
    "moderation.club_renamed": ("Your club was renamed", ("A moderator changed your club name because it broke the "
                                "naming rules. You can choose a new name once from your Home screen.")),
    "moderation.league_renamed": ("Your league was renamed", ("A moderator changed your league name because it broke "
                                  "the naming rules.")),
    "moderation.league_unlisted": ("Your league is now private", ("A moderator removed your league from public "
                                   "listings. Members can still play and you can still invite friends.")),
}
_FIELDS = ("price_lakh", "fee_lakh", "auction_id", "season_id", "offer_id", "status", "fixture_id", "result",
           "starts_at", "reward_lakh", "end_at")

# Which notifications need the manager to act. Everything else is news. Stale "needs you" items stay readable.
NEEDS_YOU = frozenset({"bid.outbid", "auction.ending", "trade.offered", "league.invited", "friend.requested",
                       "lineup.preset_unusable", "lineup.auto", "fixture.reminder"})
# Preference category for kinds a manager can switch off. Kinds not listed here are always shown.
CATEGORY = {"fixture.reminder": "match_reminder", "match.result": "match_result", "support.resolved": "support_reply",
            "friend.requested": "social", "friend.accepted": "social", "league.invited": "social",
            "lineup.auto": "lineup", "lineup.preset_unusable": "lineup"}
DEFAULTS: dict[str, bool] = {"match_reminder": False, "match_result": True, "support_reply": True, "social": True,
                             "lineup": True}
_RESULT = {"won": ("You won", "Your fixture finished in your favour."), "lost": ("You lost", "Your fixture finished. See the scorecard."),
           "tied": ("Match tied", "Your fixture finished level."), "no_contest": ("No contest", "Your fixture could not be played.")}


def _item(r: Any) -> dict[str, Any]:
    title, body = _TEXT[r.kind]
    data = {k: r.payload[k] for k in _FIELDS if k in r.payload}
    if r.kind == "match.result" and data.get("result") in _RESULT:
        title, body = _RESULT[data["result"]]
    return {"seq": r.seq, "kind": r.kind, "title": title, "body": body, "group": "needs_you" if r.kind in NEEDS_YOU else "news",
            "category": CATEGORY.get(r.kind), "resource_id": r.resource_id, "data": data, "created_at": r.created_at}


def preferences(conn: Connection, club: UUID) -> dict[str, bool]:
    out = dict(DEFAULTS)
    for r in conn.execute(text("select category, enabled from notification_prefs where club_id=:c"), {"c": club}):
        if r.category in out:
            out[r.category] = bool(r.enabled)
    return out


def opted_in(conn: Connection, club: UUID, category: str) -> bool:
    return preferences(conn, club).get(category, True)


def set_preferences(conn: Connection, club: UUID, changes: dict[str, bool]) -> dict[str, bool]:
    for cat, on in sorted(changes.items()):
        if cat not in DEFAULTS:
            raise ApiError(422, Reason.INVALID, "Unknown notification type.")
        conn.execute(text(
            "insert into notification_prefs (club_id, category, enabled) values (:c,:k,:e) "
            "on conflict (club_id, category) do update set enabled=:e, updated_at=now()"),
            {"c": club, "k": cat, "e": on})
    return preferences(conn, club)


def inbox(conn: Connection, club: UUID, limit: int = 30, before: int | None = None) -> dict[str, Any]:
    topic = f"club:{club}"
    off = {c for c, on in preferences(conn, club).items() if not on}
    kinds = [k for k in _TEXT if CATEGORY.get(k) not in off]
    last = conn.execute(text("select last_read_seq from inbox_cursor where club_id=:c"),
                        {"c": club}).scalar_one_or_none() or 0
    rows = conn.execute(text(
        "select seq, kind, resource_id, payload, created_at from outbox where topic=:t and "
        "kind = any(:k) and (cast(:b as bigint) is null or seq < :b) order by seq desc limit :n"),
        {"t": topic, "k": kinds, "b": before, "n": limit}).all()
    unread = conn.execute(text("select count(*) from outbox where topic=:t and kind = any(:k) and "
                               "seq > :l"), {"t": topic, "k": kinds, "l": last}).scalar_one()
    return {"unread": int(unread), "last_read_seq": int(last), "items": [_item(r) for r in rows]}


def mark_read(conn: Connection, club: UUID, up_to_seq: int) -> dict[str, Any]:
    top = conn.execute(text("select coalesce(max(seq),0) from outbox where topic=:t"),
                       {"t": f"club:{club}"}).scalar_one()
    if up_to_seq < 0 or up_to_seq > top:
        raise ApiError(422, Reason.INVALID, "Unknown message position.")
    conn.execute(text(
        "insert into inbox_cursor (club_id,last_read_seq) values (:c,:s) "
        "on conflict (club_id) do update set last_read_seq = greatest(inbox_cursor.last_read_seq, :s), "
        "updated_at = now()"), {"c": club, "s": up_to_seq})
    return inbox(conn, club, limit=1)
