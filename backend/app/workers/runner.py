"""Worker entrypoint: python -m app.workers.runner. Same code/image as the API."""
import logging
import os
import threading
import time
import urllib.request
from collections.abc import Callable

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


SWEEP_EVERY = 30.0  # seconds between the slower sweeps (settle, start, play, purge...)
RETRY_AFTER = 10.0  # embedded mode: pause after a failed pass before trying again
log = logging.getLogger("boundary.worker")


def sweep(engine: Engine) -> None:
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


def run(engine: Engine, worker_id: str, stop: threading.Event | None = None, tolerant: bool = False) -> None:
    """The worker loop. The separate worker runs it with tolerant=False, so a failure ends the process and the
    platform restarts it. Embedded in the API (tolerant=True) a failure is logged by type only (messages can
    carry query parameters) and retried, because the thread must not die silently while the API keeps serving."""
    stop = stop or threading.Event()
    last_beat = last_sweep = float("-inf")
    while not stop.is_set():
        try:
            if time.monotonic() - last_beat >= 15:
                beat(engine, worker_id)
                last_beat = time.monotonic()
            if time.monotonic() - last_sweep >= SWEEP_EVERY:
                last_sweep = time.monotonic()
                sweep(engine)
            live = live_due(engine)  # over windows are 18 s, so live matches are checked every second
            stats = run_once(engine, HANDLERS)
            pause = 1.0 if live or sum(stats.values()) else 5.0
        except Exception as e:
            if not tolerant:
                raise
            log.error("embedded worker pass failed: %s", type(e).__name__)
            pause = RETRY_AFTER
        stop.wait(pause)


def keep_awake(base_url: str, stop: threading.Event, every: float = 600.0,
               get: Callable[[str], object] | None = None) -> None:
    """Free web services sleep after 15 minutes without visitors, which would also stop the embedded worker.
    Visiting our own public health page every 10 minutes keeps the service awake. A failed visit is ignored."""
    url = base_url.rstrip("/") + "/health/live"
    fetch = get or (lambda u: urllib.request.urlopen(u, timeout=20).close())
    while not stop.wait(every):
        try:
            fetch(url)
        except (OSError, ValueError) as e:  # network errors (urllib raises OSError subclasses)
            log.warning("keep-awake visit failed: %s", type(e).__name__)


def start_embedded(stop: threading.Event) -> list[threading.Thread]:
    """Start the worker loop (and the keep-awake visitor when Render tells us our public URL) inside the API."""
    engine = make_engine(settings.database_url)
    threads = [threading.Thread(target=run, args=(engine, f"embedded-{os.getpid()}", stop),
                                kwargs={"tolerant": True}, name="embedded-worker", daemon=True)]
    if settings.render_external_url:
        threads.append(threading.Thread(target=keep_awake, args=(settings.render_external_url, stop),
                                        name="embedded-keep-awake", daemon=True))
    for t in threads:
        t.start()
    return threads


def main() -> None:
    run(make_engine(settings.database_url), f"worker-{os.getpid()}")


if __name__ == "__main__":
    main()
