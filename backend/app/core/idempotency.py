"""Request idempotency (contract section 5): scoped to principal+operation, bound to canonical hash.

A deterministic rejection (an ApiError 4xx that is not retryable and not a rate limit) is stored too, so a
retry with the same key and body gets the same answer instead of running again against changed state.
Its business effects are rolled back to a savepoint; only the receipt commits. The stored response is
{"rejection": {code, message, details, retryable}} with the error's status; callers turn it back into an
ApiError with raise_if_rejection() after the transaction commits."""
import hashlib
import json
from collections.abc import Callable
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources


def canonical_hash(body: Any) -> str:
    raw = json.dumps(body, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(raw.encode()).hexdigest()


def run_idempotent(
    conn: Connection,
    *,
    principal: UUID,
    operation: str,
    key: str,
    request: Any,
    handler: Callable[[], tuple[int, dict[str, Any]]],
) -> tuple[int, dict[str, Any], bool]:
    """Returns (status, response, replayed). Handler runs in the caller's transaction, so the
    receipt and the business effect commit or roll back together."""
    h = canonical_hash(request)
    lock_resources(conn, [("receipt", f"{principal}:{operation}:{key}")])
    row = conn.execute(
        text("select request_hash, http_status, response from request_receipts "
             "where principal=:p and operation=:o and idempotency_key=:k"),
        {"p": principal, "o": operation, "k": key},
    ).one_or_none()
    if row is not None:
        if row.request_hash != h:
            raise ApiError(409, Reason.IDEMPOTENCY_KEY_REUSED,
                           "Idempotency key was used with a different request.")
        return row.http_status, row.response, True
    try:
        with conn.begin_nested():
            status, response = handler()
    except ApiError as err:
        if not _storable(err):
            raise
        status, response = err.status, {"rejection": {
            "code": err.code.value, "message": err.message, "details": err.details,
            "retryable": err.retryable}}
    conn.execute(
        text("insert into request_receipts (principal,operation,idempotency_key,request_hash,"
             "http_status,response) values (:p,:o,:k,:h,:s,cast(:r as jsonb))"),
        {"p": principal, "o": operation, "k": key, "h": h, "s": status, "r": json.dumps(response)},
    )
    return status, response, False


def _storable(err: ApiError) -> bool:
    return 400 <= err.status < 500 and err.status != 429 and not err.retryable


def raise_if_rejection(status: int, response: dict[str, Any]) -> None:
    """Re-raise a stored (or just stored) rejection. Call after the transaction has committed."""
    rej = response.get("rejection") if status >= 400 else None
    if isinstance(rej, dict):
        raise ApiError(status, Reason(rej["code"]), str(rej["message"]),
                       retryable=bool(rej.get("retryable")), details=dict(rej.get("details") or {}))
