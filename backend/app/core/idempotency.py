"""Request idempotency (contract section 5): scoped to principal+operation, bound to canonical hash."""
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
    status, response = handler()
    conn.execute(
        text("insert into request_receipts (principal,operation,idempotency_key,request_hash,"
             "http_status,response) values (:p,:o,:k,:h,:s,cast(:r as jsonb))"),
        {"p": principal, "o": operation, "k": key, "h": h, "s": status, "r": json.dumps(response)},
    )
    return status, response, False
