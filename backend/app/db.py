"""Engine, transactions with bounded retry, and the global advisory-lock protocol (contract section 5)."""
import hashlib
import random
import time
from collections.abc import Callable, Iterable

from sqlalchemy import Connection, Engine, create_engine, text
from sqlalchemy.exc import DBAPIError, OperationalError

from app.core.errors import ApiError, Reason

RETRY_SQLSTATES = {"40001", "40P01"}  # serialization failure, deadlock detected
MAX_ATTEMPTS = 5


def make_engine(url: str) -> Engine:
    # prepare_threshold=None: safe behind Supabase's transaction-mode pooler (no server-side prepared statements).
    return create_engine(url, pool_pre_ping=True, future=True, connect_args={"prepare_threshold": None})


def _sqlstate(exc: BaseException) -> str | None:
    orig = getattr(exc, "orig", None)
    return getattr(orig, "sqlstate", None) or getattr(orig, "pgcode", None)


def run_in_transaction[T](engine: Engine, fn: Callable[[Connection], T]) -> T:
    """READ COMMITTED transaction; retries deadlock/serialization with jitter; 503 on exhaustion."""
    for attempt in range(MAX_ATTEMPTS):
        try:
            with engine.begin() as conn:
                return fn(conn)
        except (DBAPIError, OperationalError) as exc:
            if _sqlstate(exc) in RETRY_SQLSTATES and attempt < MAX_ATTEMPTS - 1:
                time.sleep(min(0.05 * 2**attempt, 1.0) * (0.5 + random.random()))
                continue
            if _sqlstate(exc) in RETRY_SQLSTATES:
                raise ApiError(503, Reason.RETRYABLE, "Temporarily busy, retry.", retryable=True) from exc
            raise
    raise AssertionError("unreachable")


def lock_key(kind: str, ident: str) -> int:
    """Typed resource key -> signed 63-bit int. A hash collision only adds serialisation."""
    h = hashlib.blake2b(f"{kind}:{ident}".encode(), digest_size=8).digest()
    return int.from_bytes(h, "big") & 0x7FFF_FFFF_FFFF_FFFF


def lock_resources(conn: Connection, resources: Iterable[tuple[str, str]]) -> None:
    """Take transaction-scoped advisory locks in one global (sorted numeric) order."""
    for key in sorted({lock_key(k, i) for k, i in resources}):
        conn.execute(text("select pg_advisory_xact_lock(:k)"), {"k": key})
