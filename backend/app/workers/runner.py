"""Worker entrypoint: python -m app.workers.runner. Same code/image as the API."""
import os
import time

from sqlalchemy import Engine, text

from app.config import settings
from app.core.ratelimit import purge
from app.db import make_engine
from app.domains.accounts.privacy import erase_auth_users, purge_due
from app.domains.leagues.schedule import start_due
from app.domains.leagues.season_run import play_due
from app.domains.leagues.service import cancel_due
from app.domains.market.discovery import notify_ending, prune_watches
from app.domains.market.settlement import settle_due
from app.domains.market.trades import expire_due
from app.domains.match.live import live_due
from app.domains.players.aging import age_due
from app.workers.handlers import HANDLERS
from app.workers.queue import enqueue, run_once


def beat(engine: Engine, worker_id: str) -> None:
    with engine.begin() as c:
        c.execute(text("insert into worker_heartbeats (worker_id) values (:w) "
                       "on conflict (worker_id) do update set beat_at = now()"), {"w": worker_id})


def main() -> None:
    engine = make_engine(settings.database_url)
    worker_id = f"worker-{os.getpid()}"
    last_beat = 0.0
    last_sweep = 0.0
    while True:
        if time.monotonic() - last_beat >= 15:
            beat(engine, worker_id)
            last_beat = time.monotonic()
        if time.monotonic() - last_sweep >= 30:
            settle_due(engine)
            notify_ending(engine)
            prune_watches(engine)
            expire_due(engine)
            purge(engine)
            cancel_due(engine)
            start_due(engine)
            play_due(engine)
            age_due(engine)
            purge_due(engine)
            erase_auth_users(engine, settings.supabase_url, settings.supabase_service_role_key)
            with engine.begin() as c:  # one feed job per 15-minute bucket
                enqueue(c, kind="market.feed", dedupe_key=f"feed:{int(time.time() // 900)}")
            last_sweep = time.monotonic()
        live = live_due(engine)  # over windows are 18 s, so live matches are checked every second
        stats = run_once(engine, HANDLERS)
        time.sleep(1 if live or sum(stats.values()) else 5)


if __name__ == "__main__":
    main()
