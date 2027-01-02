"""Read-only staff overview. No currency edits and no remedies: those need their own ADR, two-person
approval and a reason field. Every read is written to the append-only staff_audit table."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, Engine, text

from app.core.errors import ApiError, Reason


def _deny() -> ApiError:
    # Same answer for "flag off", "not staff" and "no MFA": do not reveal the console exists.
    return ApiError(404, Reason.NOT_FOUND, "Not found.")


def require_staff(conn: Connection, account: UUID, aal: str | None, *, need_mfa: bool) -> str:
    """The member's role, or the neutral 404. With need_mfa the session must also be aal2 (second step done)."""
    on = conn.execute(text("select coalesce((select enabled from feature_flags where name='staff_console'),false)")
                      ).scalar_one()
    role = conn.execute(text("select role from staff_members where account_id=:a"), {"a": account}).scalar()
    if not on or role is None or (need_mfa and aal != "aal2"):
        raise _deny()
    return str(role)


def access(conn: Connection, account: UUID, role: str, second_step_done: bool) -> dict[str, Any]:
    """For a staff member only: whether this session still needs the second sign-in step. Audited."""
    conn.execute(text("insert into staff_audit (account_id, action) values (:a,'access')"), {"a": account})
    return {"role": role, "second_step_done": second_step_done}


def record_denied(engine: Engine, account: UUID) -> None:
    """Write a denied attempt in its own transaction (the request's transaction has rolled back)."""
    with engine.begin() as c:
        c.execute(text("insert into staff_audit (account_id, action) values (:a,'denied')"), {"a": account})


def _count(conn: Connection, q: str) -> int:
    return int(conn.execute(text(q)).scalar_one())


def overview(conn: Connection, account: UUID) -> dict[str, Any]:
    conn.execute(text("insert into staff_audit (account_id, action) values (:a,'overview')"), {"a": account})
    jobs = {r.status: int(r.n) for r in conn.execute(text("select status, count(*) n from jobs group by status"))}
    beat = conn.execute(text("select extract(epoch from (now() - max(beat_at))) from worker_heartbeats")).scalar_one()
    return {
        "accounts": _count(conn, "select count(*) from accounts"),
        "clubs": _count(conn, "select count(*) from clubs"),
        "leagues": _count(conn, "select count(*) from leagues"),
        "jobs": jobs,
        "outbox_pending": _count(conn, "select count(*) from outbox where state<>'sent'"),
        "worker_heartbeat_age_seconds": None if beat is None else int(float(beat)),
        "flags": {r.name: bool(r.enabled) for r in conn.execute(text("select name, enabled from feature_flags"))},
    }
