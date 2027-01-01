"""Failure isolation for worker sweeps: one bad item or one bad sweep must never stop the rest.

`item` runs one unit of work (already its own transaction). On failure it logs and returns None, and the
item waits an exponential backoff before this worker tries it again, so a poisoned row does not burn every
loop. `run` does the same for a whole sweep.

The backoff map lives in process memory on purpose: it only spaces out retries. PostgreSQL stays the only
source of truth, nothing is queued or locked here, and a restart simply retries each item once.

Logs carry the sweep or item kind, the row id and the exception type, never the message: messages can
contain SQL parameters such as bids or seeds (CLAUDE.md logging rule).
"""
import logging
import time
from collections.abc import Callable

log = logging.getLogger("boundary.worker")

BACKOFF_BASE_S = 30.0
BACKOFF_CAP_S = 1800.0
MAX_TRACKED = 10_000

# (kind, id) -> (consecutive failures, monotonic time before which the item is skipped)
_failed: dict[tuple[str, str], tuple[int, float]] = {}


def reset() -> None:
    _failed.clear()


def failures() -> dict[tuple[str, str], int]:
    return {k: n for k, (n, _) in _failed.items()}


def item[T](kind: str, item_id: object, fn: Callable[[], T], *,
         clock: Callable[[], float] = time.monotonic) -> T | None:
    key = (kind, str(item_id))
    now = clock()
    prev = _failed.get(key)
    if prev is not None and now < prev[1]:
        return None
    try:
        out = fn()
    except Exception as exc:  # noqa: BLE001  isolation is the point; interrupts still propagate
        n = (prev[0] if prev else 0) + 1
        if key not in _failed and len(_failed) >= MAX_TRACKED:
            _failed.pop(next(iter(_failed)))  # forget the oldest; it is simply retried sooner
        _failed[key] = (n, now + min(BACKOFF_CAP_S, BACKOFF_BASE_S * 2 ** (n - 1)))
        log.error("sweep item failed kind=%s id=%s error=%s failures=%d", kind, key[1], type(exc).__name__, n)
        return None
    if prev is not None:
        del _failed[key]
    return out


def run[T](name: str, fn: Callable[[], T], default: T) -> T:
    try:
        return fn()
    except Exception as exc:  # noqa: BLE001
        log.error("sweep failed name=%s error=%s", name, type(exc).__name__)
        return default
