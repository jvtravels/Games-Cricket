"""Support reports (screen 48). Players file reports about bugs, conduct, their account or payments and read
back their own; staff list open reports and resolve them. Message bodies are never logged.

Anti-spam caps are counted from the reports themselves (sliding windows on the DB clock, under a per-account
advisory lock), so they hold across API instances and restarts and need no long-lived counter rows."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources
from app.workers.queue import outbox_add

PER_HOUR = 5
PER_DAY = 20
STAFF_PAGE = 100
MINE_PAGE = 50

_COLS = "id, category, message, fixture_id, subject_club_id, subject_league_id, status, created_at, resolved_at"


# Staff see who and what a report is about (names and the subject club's account id), never an email or balance.
_STAFF_SEL = (
    "select r.id, r.category, r.message, r.fixture_id, r.subject_club_id, r.subject_league_id, r.status, "
    "r.created_at, r.resolved_at, r.account_id, r.club_id, cl.name as club_name, sc.name as subject_club_name, "
    "sc.account_id as subject_account_id, sl.name as subject_league_name "
    "from support_reports r left join clubs cl on cl.id = r.club_id left join clubs sc on sc.id = r.subject_club_id "
    "left join leagues sl on sl.id = r.subject_league_id")


def _invalid(msg: str, field: str) -> ApiError:
    return ApiError(422, Reason.INVALID, msg, details={"fields": [field]})


def _check_caps(c: Connection, account: UUID) -> None:
    row = c.execute(text(
        "select count(*) filter (where created_at > now() - interval '1 hour') as hour, count(*) as day, "
        "min(created_at) filter (where created_at > now() - interval '1 hour') as oldest_hour, "
        "min(created_at) as oldest_day "
        "from support_reports where account_id=:a and created_at > now() - interval '1 day'"),
        {"a": account}).one()
    if row.hour >= PER_HOUR:
        wait = c.execute(text("select greatest(1, ceil(extract(epoch from (:t + interval '1 hour' - now()))))::int"),
                         {"t": row.oldest_hour}).scalar_one()
    elif row.day >= PER_DAY:
        wait = c.execute(text("select greatest(1, ceil(extract(epoch from (:t + interval '1 day' - now()))))::int"),
                         {"t": row.oldest_day}).scalar_one()
    else:
        return
    raise ApiError(429, Reason.RATE_LIMITED,
                   f"You can send {PER_HOUR} reports an hour and {PER_DAY} a day. Try again later.",
                   retryable=True, details={"retry_after_s": int(wait)})


def create(c: Connection, account: UUID, category: str, message: str,
           fixture_id: UUID | None, subject_club_id: UUID | None,
           subject_league_id: UUID | None = None) -> dict[str, Any]:
    lock_resources(c, [("support", str(account))])  # serialises the cap check for one account
    _check_caps(c, account)
    club = c.execute(text("select id from clubs where account_id=:a"), {"a": account}).scalar()
    if subject_club_id is not None:
        if subject_club_id == club:
            raise _invalid("Choose another club, not your own.", "subject_club_id")
        if c.execute(text("select 1 from clubs where id=:s"), {"s": subject_club_id}).first() is None:
            raise _invalid("That club was not found.", "subject_club_id")
    if subject_league_id is not None:
        # A private league the reporter is not in looks the same as one that does not exist.
        seen = c.execute(text(
            "select 1 from leagues l where l.id=:l and (l.visibility='public' or l.commissioner_club_id=:c or exists("
            "select 1 from season_members m join seasons s on s.id=m.season_id where s.league_id=l.id "
            "and m.club_id=:c))"), {"l": subject_league_id, "c": club}).first()
        if seen is None:
            raise _invalid("That league was not found.", "subject_league_id")
    if fixture_id is not None:
        # Evidence stays scoped: only a match the reporter's own club played in.
        own = c.execute(text("select 1 from fixtures where id=:f and :c in (home_club_id, away_club_id)"),
                        {"f": fixture_id, "c": club}).first() if club is not None else None
        if own is None:
            raise _invalid("That match is not one of yours.", "fixture_id")
    row = c.execute(text(
        "insert into support_reports (account_id, club_id, category, fixture_id, subject_club_id, subject_league_id, "
        f"message) values (:a, :c, :cat, :f, :s, :l, :m) returning {_COLS}"),
        {"a": account, "c": club, "cat": category, "f": fixture_id, "s": subject_club_id, "l": subject_league_id,
         "m": message}).one()
    return dict(row._mapping)


def mine(c: Connection, account: UUID) -> dict[str, Any]:
    rows = c.execute(text(f"select {_COLS} from support_reports where account_id=:a "
                          "order by created_at desc, id limit :n"), {"a": account, "n": MINE_PAGE})
    return {"items": [dict(r._mapping) for r in rows]}


def staff_open(c: Connection, staff: UUID) -> dict[str, Any]:
    c.execute(text("insert into staff_audit (account_id, action) values (:a, 'support_list')"), {"a": staff})
    rows = c.execute(text(
        f"{_STAFF_SEL} "
        "where r.status = 'open' order by r.created_at, r.id limit :n"), {"n": STAFF_PAGE})
    total = c.execute(text("select count(*) from support_reports where status='open'")).scalar_one()
    return {"items": [dict(r._mapping) for r in rows], "open_total": int(total)}


def staff_resolve(c: Connection, staff: UUID, report: UUID) -> dict[str, Any]:
    """Resolving twice is a no-op that returns the report as it is, so a retried click is safe."""
    changed = c.execute(text("update support_reports set status='resolved', resolved_at=now(), resolved_by=:s "
                             "where id=:r and status='open' returning club_id"), {"s": staff, "r": report}).one_or_none()
    if changed is not None and changed.club_id is not None:  # only the first resolve notifies the reporter
        outbox_add(c, topic=f"club:{changed.club_id}", kind="support.resolved", resource_id=str(report), payload={})
    row = c.execute(text(
        f"{_STAFF_SEL} where r.id=:r"), {"r": report}).one_or_none()
    if row is None:
        raise ApiError(404, Reason.NOT_FOUND, "Not found.")
    c.execute(text("insert into staff_audit (account_id, action) values (:a, :x)"),
              {"a": staff, "x": f"support_resolve {report}"})
    return dict(row._mapping)
