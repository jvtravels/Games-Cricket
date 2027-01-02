"""One-off sweep for hosts with no always-on worker (the free staging plan):
    python -m app.workers.accounts_sweep
Anonymises accounts past their grace period, then removes their login records. Prints counts only."""
from app.config import settings
from app.db import make_engine
from app.domains.accounts.privacy import erase_auth_users, purge_due


def main() -> None:
    engine = make_engine(settings.database_url)
    purged = purge_due(engine, limit=1000)
    erased = erase_auth_users(engine, settings.supabase_url, settings.supabase_service_role_key, limit=1000)
    print(f"anonymised={purged} logins_erased={erased}")


if __name__ == "__main__":
    main()
