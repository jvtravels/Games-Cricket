import logging
from collections.abc import Callable
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Request
from sqlalchemy import Connection

from app.config import settings
from app.contracts.support import StaffSupportReport, StaffSupportReportList
from app.core import ratelimit
from app.core.errors import ApiError
from app.db import run_in_transaction
from app.domains.staff import service
from app.domains.support import service as support
from app.security import current_principal

router = APIRouter(prefix="/staff/v1")
log = logging.getLogger("boundary.staff")
READS_PER_MINUTE = 30


class _Denied(Exception):
    """Raised only by the access check, so a not-found from the work itself is not audited as a denial."""

    def __init__(self, err: ApiError) -> None:
        self.err = err


def _as_staff[T](request: Request, fn: Callable[[Connection, UUID], T]) -> T:
    return _guarded(request, lambda conn, account, _role, _aal: fn(conn, account), need_mfa=settings.staff_require_mfa)


def _guarded[T](request: Request, fn: Callable[[Connection, UUID, str, str | None], T], *, need_mfa: bool) -> T:
    p = current_principal(request)
    engine = request.app.state.engine
    # Counted before the access check, so denied attempts are limited too. Keyed by account id only.
    ratelimit.hit(engine, f"staff:{p.account_id}", READS_PER_MINUTE, 60)
    # The principal check already validated the token; read the assurance level from the same verified claims.
    token = request.headers["authorization"].partition(" ")[2]
    aal = request.app.state.verifier.verify(token).get("aal")

    def work(conn: Connection) -> T:
        try:
            role = service.require_staff(conn, p.account_id, aal, need_mfa=need_mfa)
        except ApiError as e:
            raise _Denied(e) from None
        return fn(conn, p.account_id, role, aal)
    try:
        return run_in_transaction(engine, work)
    except _Denied as d:
        # The denial rolled back the request transaction; record it on its own so it survives.
        service.record_denied(engine, p.account_id)
        log.warning("staff access denied", extra={"account_id": str(p.account_id)})
        raise d.err from None


@router.get("/access")
def access(request: Request) -> dict[str, Any]:
    """Staff members only (404 to everyone else): whether the second sign-in step is still needed, so the
    console can offer it. Shows no data; the data routes still require the second step."""
    need = settings.staff_require_mfa
    return _guarded(request, lambda conn, account, role, aal: service.access(
        conn, account, role, (not need) or aal == "aal2"), need_mfa=False)


@router.get("/overview")
def overview(request: Request) -> dict[str, Any]:
    return _as_staff(request, service.overview)


@router.get("/support/reports", response_model=StaffSupportReportList)
def support_reports(request: Request) -> Any:
    """Open support reports, oldest first. Every read is audited."""
    return _as_staff(request, support.staff_open)


@router.post("/support/reports/{report_id}/resolve", response_model=StaffSupportReport)
def support_resolve(report_id: UUID, request: Request) -> Any:
    """Mark a report resolved (idempotent: resolving again returns it unchanged). Audited."""
    return _as_staff(request, lambda c, staff: support.staff_resolve(c, staff, report_id))
