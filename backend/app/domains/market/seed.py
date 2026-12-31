"""One-off launch seeding: `python -m app.domains.market.seed [target]` (local or staging only)."""
import sys

from app.config import settings
from app.db import make_engine, run_in_transaction
from app.domains.market.feeder import SEED_TARGET, seed_initial_lots

if __name__ == "__main__":
    n = int(sys.argv[1]) if len(sys.argv) > 1 else SEED_TARGET
    print(run_in_transaction(make_engine(settings.database_url), lambda c: seed_initial_lots(c, n)))
