"""Grant or revoke staff membership from an operator shell, never from the app:
    python -m app.domains.staff.admin grant <account-uuid> --reason "why"
    python -m app.domains.staff.admin revoke <account-uuid> --reason "why"
Each change writes an audit row in the same transaction. Prints the outcome only, never personal data."""
import argparse
from uuid import UUID

from sqlalchemy import Engine, text


def grant(engine: Engine, account: UUID, reason: str) -> bool:
    reason = reason.strip()
    if len(reason) < 5:
        raise ValueError("A reason of at least 5 characters is required.")
    with engine.begin() as c:
        if c.execute(text("select 1 from accounts where id=:a and status='active'"), {"a": account}).first() is None:
            raise ValueError("No active account with that id.")
        added = c.execute(text("insert into staff_members (account_id, role) values (:a,'viewer') on conflict do nothing"),
                          {"a": account}).rowcount
        if added:
            c.execute(text("insert into staff_audit (account_id, action) values (:a, :x)"),
                      {"a": account, "x": f"granted viewer: {reason[:200]}"})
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
    a = ap.parse_args()
    engine = make_engine(settings.database_url)
    changed = (grant if a.action == "grant" else revoke)(engine, a.account, a.reason)
    print(f"{a.action}: {'done' if changed else 'no change'}")


if __name__ == "__main__":
    main()
