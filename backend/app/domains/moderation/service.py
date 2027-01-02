"""Content moderation by staff moderators (flag `moderation`, default off).

Moderators can rename a club or league to a neutral name, take a league out of public listings, and suspend or
unsuspend an account. Each action writes one row to the append-only moderation_actions table (with the reason,
the old and new value, the report it answers and the policy version), one staff_audit row, and an inbox notice to
the owner. Renames count as strikes against the owner's account; a suspension needs enough recent strikes unless
the moderator marks the case severe (policy in policy.py). Staff accounts and the moderator's own account cannot
be suspended here. Nothing is deleted: a suspended player's club stays in the database and is hidden from public
views by the existing suspended-account checks. No email, auth subject or balance is ever returned."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.core.names import skeleton
from app.db import lock_resources
from app.domains.clubs.service import normalize
from app.domains.moderation.policy import MODERATION_POLICY
from app.workers.queue import outbox_add

SEARCH_LIMIT = 20
_ACTION_COLS = ("id, kind, target_account_id, club_id, league_id, report_id, reason, old_value, new_value, strike, "
                "severe, policy_version, at")


def _not_found() -> ApiError:
    return ApiError(404, Reason.NOT_FOUND, "Not found.")


def _conflict(msg: str) -> ApiError:
    return ApiError(409, Reason.INVALID, msg)


def _audit(c: Connection, staff: UUID, action: str) -> None:
    c.execute(text("insert into staff_audit (account_id, action) values (:a, :x)"), {"a": staff, "x": action})


def _strikes_sql(account_col: str) -> str:
    return (f"(select count(*) from moderation_actions m where m.target_account_id = {account_col} and m.strike "
            f"and m.at > now() - make_interval(days => {int(MODERATION_POLICY.strike_window_days)}))")


def strikes(c: Connection, account: UUID) -> int:
    return int(c.execute(text(f"select {_strikes_sql(':a')}"), {"a": account}).scalar_one())


def _like(q: str) -> str:
    return "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"


def search_clubs(c: Connection, staff: UUID, q: str) -> dict[str, Any]:
    _audit(c, staff, "moderation_search clubs")
    rows = c.execute(text(
        "select cl.id, cl.name, cl.city, cl.account_id, a.status as account_status, cl.rename_allowed, "
        f"coalesce({_strikes_sql('cl.account_id')}, 0) as strikes "
        "from clubs cl left join accounts a on a.id = cl.account_id "
        "where cl.name ilike :q escape '\\' order by cl.name, cl.id limit :n"), {"q": _like(q), "n": SEARCH_LIMIT})
    return {"items": [dict(r._mapping) for r in rows]}


def search_leagues(c: Connection, staff: UUID, q: str) -> dict[str, Any]:
    _audit(c, staff, "moderation_search leagues")
    rows = c.execute(text(
        "select l.id, l.name, l.visibility, l.commissioner_club_id, cl.name as commissioner_club_name, "
        "cl.account_id as commissioner_account_id, a.status as account_status, "
        f"coalesce({_strikes_sql('cl.account_id')}, 0) as strikes "
        "from leagues l join clubs cl on cl.id = l.commissioner_club_id left join accounts a on a.id = cl.account_id "
        "where l.name ilike :q escape '\\' order by l.name, l.id limit :n"), {"q": _like(q), "n": SEARCH_LIMIT})
    return {"items": [dict(r._mapping) for r in rows]}


def _record(c: Connection, staff: UUID, kind: str, reason: str, *, target: UUID | None = None,
            club: UUID | None = None, league: UUID | None = None, report: UUID | None = None,
            old: str | None = None, new: str | None = None, strike: bool = False,
            severe: bool = False) -> dict[str, Any]:
    if report is not None:
        # the report this action answers is resolved by the same moderator, in the same transaction
        if c.execute(text("select 1 from support_reports where id=:r"), {"r": report}).first() is None:
            raise ApiError(422, Reason.INVALID, "That report was not found.", details={"fields": ["report_id"]})
        c.execute(text("update support_reports set status='resolved', resolved_at=now(), resolved_by=:s "
                       "where id=:r and status='open'"), {"s": staff, "r": report})
    row = c.execute(text(
        "insert into moderation_actions (staff_account_id, kind, target_account_id, club_id, league_id, report_id, "
        "reason, old_value, new_value, strike, severe, policy_version) "
        "values (:s, :k, :t, :c, :l, :r, :why, :o, :n, :st, :sv, :pv) "
        f"returning {_ACTION_COLS}"),
        {"s": staff, "k": kind, "t": target, "c": club, "l": league, "r": report, "why": reason, "o": old, "n": new,
         "st": strike, "sv": severe, "pv": MODERATION_POLICY.version}).one()
    _audit(c, staff, f"moderation {kind} {row.id}")
    return dict(row._mapping)


def _neutral_club_name(c: Connection, club: UUID) -> tuple[str, str, str]:
    hexid = str(club).replace("-", "")
    for n in (6, 8, 10, 12, 32):
        name = f"Club {hexid[:n]}"
        skel = skeleton(name)
        lock_resources(c, [("clubname", skel)])
        holder = c.execute(text("select id from clubs where name_skeleton=:k"), {"k": skel}).scalar()
        if holder is None or holder == club:
            return name, normalize(name), skel
    raise ApiError(503, Reason.RETRYABLE, "Busy. Please retry.", retryable=True)  # pragma: no cover


def rename_club(c: Connection, staff: UUID, club: UUID, reason: str, report: UUID | None) -> dict[str, Any]:
    row = c.execute(text("select name, account_id from clubs where id=:c for update"), {"c": club}).one_or_none()
    if row is None:
        raise _not_found()
    name, norm, skel = _neutral_club_name(c, club)
    c.execute(text("update clubs set name=:n, name_normalized=:nn, name_skeleton=:sk, rename_allowed=true, "
                   "version=version+1, updated_at=now() where id=:c"), {"n": name, "nn": norm, "sk": skel, "c": club})
    action = _record(c, staff, "club_rename", reason, target=row.account_id, club=club, report=report,
                     old=row.name, new=name, strike=row.account_id is not None)
    outbox_add(c, topic=f"club:{club}", kind="moderation.club_renamed", resource_id=str(club), payload={})
    return action


def _league(c: Connection, league: UUID) -> Any:
    row = c.execute(text("select l.name, l.visibility, l.commissioner_club_id, cl.account_id from leagues l "
                         "join clubs cl on cl.id = l.commissioner_club_id where l.id=:l for update of l"),
                    {"l": league}).one_or_none()
    if row is None:
        raise _not_found()
    return row


def rename_league(c: Connection, staff: UUID, league: UUID, reason: str, report: UUID | None) -> dict[str, Any]:
    row = _league(c, league)
    name = f"League {str(league).replace('-', '')[:6]}"
    c.execute(text("update leagues set name=:n where id=:l"), {"n": name, "l": league})
    action = _record(c, staff, "league_rename", reason, target=row.account_id, league=league, report=report,
                     old=row.name, new=name, strike=row.account_id is not None)
    outbox_add(c, topic=f"club:{row.commissioner_club_id}", kind="moderation.league_renamed",
               resource_id=str(league), payload={})
    return action


def unlist_league(c: Connection, staff: UUID, league: UUID, reason: str, report: UUID | None) -> dict[str, Any]:
    row = _league(c, league)
    if row.visibility == "private":
        raise _conflict("That league is already private.")
    c.execute(text("update leagues set visibility='private' where id=:l"), {"l": league})
    action = _record(c, staff, "league_unlist", reason, target=row.account_id, league=league, report=report,
                     old="public", new="private")
    outbox_add(c, topic=f"club:{row.commissioner_club_id}", kind="moderation.league_unlisted",
               resource_id=str(league), payload={})
    return action


def suspend(c: Connection, staff: UUID, account: UUID, reason: str, severe: bool,
            report: UUID | None) -> dict[str, Any]:
    if account == staff:
        raise _conflict("You can't suspend your own account.")
    if c.execute(text("select 1 from staff_members where account_id=:a"), {"a": account}).first() is not None:
        raise _conflict("Staff accounts can't be suspended here. Revoke their staff role first.")
    status = c.execute(text("select status from accounts where id=:a for update"), {"a": account}).scalar()
    if status is None:
        raise _not_found()
    if status in ("suspended", "deleting", "deleted"):
        raise _conflict("That account is not active.")
    have, need = strikes(c, account), MODERATION_POLICY.suspend_after_strikes
    if not severe and have < need:
        raise _conflict(f"Suspension needs {need} strikes in {MODERATION_POLICY.strike_window_days} days, "
                        f"or a severe case. This account has {have}.")
    c.execute(text("update accounts set status='suspended', version=version+1, updated_at=now() where id=:a"),
              {"a": account})
    return _record(c, staff, "suspend", reason, target=account, report=report, old=str(status), new="suspended",
                   severe=severe)


def unsuspend(c: Connection, staff: UUID, account: UUID, reason: str, report: UUID | None) -> dict[str, Any]:
    status = c.execute(text("select status from accounts where id=:a for update"), {"a": account}).scalar()
    if status is None:
        raise _not_found()
    if status != "suspended":
        raise _conflict("That account is not suspended.")
    prev = c.execute(text("select old_value from moderation_actions where target_account_id=:a and kind='suspend' "
                          "order by at desc, id desc limit 1"), {"a": account}).scalar()
    restore = prev if prev in ("onboarding", "active") else "active"
    c.execute(text("update accounts set status=:s, version=version+1, updated_at=now() where id=:a"),
              {"s": restore, "a": account})
    return _record(c, staff, "unsuspend", reason, target=account, report=report, old="suspended", new=restore)


def ads_block(c: Connection, staff: UUID, account: UUID, reason: str, report: UUID | None) -> dict[str, Any]:
    """Stop an account earning from rewarded videos (ad integrity, adint-v1). Not a strike; the account keeps
    playing. Offers already issued pay nothing either."""
    blocked = c.execute(text("select ads_blocked from accounts where id=:a for update"), {"a": account}).scalar()
    if blocked is None:
        raise _not_found()
    if blocked:
        raise _conflict("That account is already blocked from ad rewards.")
    c.execute(text("update accounts set ads_blocked=true, version=version+1, updated_at=now() where id=:a"),
              {"a": account})
    return _record(c, staff, "ads_block", reason, target=account, report=report, old="allowed", new="blocked")


def ads_unblock(c: Connection, staff: UUID, account: UUID, reason: str, report: UUID | None) -> dict[str, Any]:
    blocked = c.execute(text("select ads_blocked from accounts where id=:a for update"), {"a": account}).scalar()
    if blocked is None:
        raise _not_found()
    if not blocked:
        raise _conflict("That account is not blocked from ad rewards.")
    c.execute(text("update accounts set ads_blocked=false, version=version+1, updated_at=now() where id=:a"),
              {"a": account})
    return _record(c, staff, "ads_unblock", reason, target=account, report=report, old="blocked", new="allowed")
