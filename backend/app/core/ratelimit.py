"""Rate limiting. Two tiers, on purpose:

* Writes and anti-abuse caps (`hit`): fixed-window counters in PostgreSQL, so they are enforced globally
  across every API instance. The counter is written in its own short transaction so a rejected request still
  counts and the increment survives the request's rollback. Window boundaries come from the DB clock.
* General reads (`hit_read`): a per-instance, in-process fixed window. It is BEST EFFORT and NON-AUTHORITATIVE:
  it resets on restart, is not shared between instances (N instances allow up to N times the cap) and an
  evicted bucket simply starts again. It exists only to shed a runaway client cheaply without writing a row
  per read. Nothing competitive depends on it; anything that must hold globally uses `hit`.

Buckets are keyed by account id (never by token or IP in logs)."""
import math
import threading
import time
from collections import OrderedDict
from collections.abc import Callable

from sqlalchemy import Engine, text

from app.core.errors import ApiError, Reason


def _reject(retry_after: int) -> ApiError:
    return ApiError(429, Reason.RATE_LIMITED, "Too many requests. Please slow down.",
                    retryable=True, details={"retry_after_s": retry_after})


def hit(engine: Engine, bucket: str, limit: int, window_s: int) -> None:
    with engine.begin() as c:
        row = c.execute(text(
            "insert into rate_limits (bucket, window_start, hits) values (:b, "
            "to_timestamp(floor(extract(epoch from now()) / :w) * :w), 1) "
            "on conflict (bucket, window_start) do update set hits = rate_limits.hits + 1 "
            "returning hits, greatest(1, ceil(:w - (extract(epoch from now()) - "
            "extract(epoch from window_start))))::int as retry_after"),
            {"b": bucket, "w": window_s}).one()
    if row.hits > limit:
        raise _reject(int(row.retry_after))


class LocalLimiter:
    """Bounded per-process fixed-window counter (see the module docstring for what it does NOT guarantee)."""

    def __init__(self, max_buckets: int = 50_000, clock: Callable[[], float] = time.monotonic) -> None:
        self._max = max_buckets
        self._clock = clock
        self._lock = threading.Lock()
        self._b: OrderedDict[str, tuple[int, int]] = OrderedDict()  # bucket -> (window index, hits)

    def __len__(self) -> int:
        return len(self._b)

    def hit(self, bucket: str, limit: int, window_s: int) -> None:
        now = self._clock()
        win = int(now // window_s)
        with self._lock:
            w, n = self._b.pop(bucket, (win, 0))
            n = n + 1 if w == win else 1
            self._b[bucket] = (win, n)  # most recently used last
            while len(self._b) > self._max:
                self._b.popitem(last=False)
        if n > limit:
            raise _reject(max(1, math.ceil((win + 1) * window_s - now)))

    def clear(self) -> None:
        with self._lock:
            self._b.clear()


READS = LocalLimiter()


def hit_read(bucket: str, limit: int, window_s: int) -> None:
    READS.hit(bucket, limit, window_s)


def purge(engine: Engine) -> int:
    with engine.begin() as c:
        return c.execute(text("delete from rate_limits where window_start < now() - interval '1 hour'")
                         ).rowcount
