"""Grant or revoke staff membership from an operator shell, never from the app:
    python -m app.domains.staff.admin grant <account-uuid> --reason "why" [--role moderator]
    python -m app.domains.staff.admin revoke <account-uuid> --reason "why"
Each change writes an audit row in the same transaction. Prints the outcome only, never personal data."""
import argparse
from uuid import UUID

from sqlalchemy import Engine, text

ROLES = ("viewer", "moderator")


def grant(engine: Engine, account: UUID, reason: str, role: str = "viewer") -> bool:
    reason = reason.strip()
    if len(reason) < 5:
        raise ValueError("A reason of at least 5 characters is required.")
    if role not in ROLES:
        raise ValueError(f"Role must be one of {', '.join(ROLES)}.")
    with engine.begin() as c:
        if c.execute(text("select 1 from accounts where id=:a and status='active'"), {"a": account}).first() is None:
            raise ValueError("No active account with that id.")
        # a new member, or an existing member whose role changes; the same role again is no change
        added = c.execute(text("insert into staff_members (account_id, role) values (:a, :r) on conflict (account_id) "
                               "do update set role=excluded.role where staff_members.role <> excluded.role"),
                          {"a": account, "r": role}).rowcount
        if added:
            c.execute(text("insert into staff_audit (account_id, action) values (:a, :x)"),
                      {"a": account, "x": f"granted {role}: {reason[:200]}"})
    return bool(added)


def revoke(engine: Engine, account: UUID, reason: str) -> bool:
    reason = reason.strip()
    if len(reason) < 5:
        raise ValueError("A reason of at least 5 characters is required.")
    with engine.begin() as c:
        gone = c.execute(text("delete from staff_members where account_id=:a"), {"a": account}).rowcount
        if gone:
            c.execute(text("insert into staff_audit (account_id, action) values (:a, :x)"),
                      {"a": account, "x": f"revoked: {reason[:200]}"})
    return bool(gone)


def main() -> None:
    from app.config import settings
    from app.db import make_engine
    ap = argparse.ArgumentParser(prog="staff-admin")
    ap.add_argument("action", choices=["grant", "revoke"])
    ap.add_argument("account", type=UUID)
    ap.add_argument("--reason", required=True)
    ap.add_argument("--role", choices=ROLES, default="viewer")
    a = ap.parse_args()
    engine = make_engine(settings.database_url)
    changed = grant(engine, a.account, a.reason, a.role) if a.action == "grant" else revoke(engine, a.account, a.reason)
    print(f"{a.action}: {'done' if changed else 'no change'}")


if __name__ == "__main__":
    main()
