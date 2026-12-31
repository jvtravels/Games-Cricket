"""Fixed-window rate limiting in PostgreSQL (no Redis, no process memory).

The counter is written in its own short transaction so a rejected request still counts and the
increment survives the request's rollback. Window boundaries come from the DB clock. Buckets are
keyed by account id (never by token or IP in logs)."""
from sqlalchemy import Engine, text

from app.core.errors import ApiError, Reason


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
        raise ApiError(429, Reason.RATE_LIMITED, "Too many requests. Please slow down.",
                       retryable=True, details={"retry_after_s": int(row.retry_after)})


def purge(engine: Engine) -> int:
    with engine.begin() as c:
        return c.execute(text("delete from rate_limits where window_start < now() - interval '1 hour'")
                         ).rowcount
