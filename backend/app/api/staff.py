import logging
from typing import Any

from fastapi import APIRouter, Request

from app.config import settings
from app.core import ratelimit
from app.core.errors import ApiError
from app.db import run_in_transaction
from app.domains.staff import service
from app.security import current_principal

router = APIRouter(prefix="/staff/v1")
log = logging.getLogger("boundary.staff")
READS_PER_MINUTE = 30


@router.get("/overview")
def overview(request: Request) -> dict[str, Any]:
    p = current_principal(request)
    engine = request.app.state.engine
    # Counted before the access check, so denied attempts are limited too. Keyed by account id only.
    ratelimit.hit(engine, f"staff:{p.account_id}", READS_PER_MINUTE, 60)
    # The principal check already validated the token; read the assurance level from the same verified claims.
    token = request.headers["authorization"].partition(" ")[2]
    aal = request.app.state.verifier.verify(token).get("aal")

    def work(conn: Any) -> dict[str, Any]:
        service.require_staff(conn, p.account_id, aal, need_mfa=settings.staff_require_mfa)
        return service.overview(conn, p.account_id)
    try:
        return run_in_transaction(engine, work)
    except ApiError as e:
        if e.status == 404:
            # The denial rolled back the request transaction; record it on its own so it survives.
            service.record_denied(engine, p.account_id)
            log.warning("staff access denied", extra={"account_id": str(p.account_id)})
        raise
