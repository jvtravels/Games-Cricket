from typing import Any

from fastapi import APIRouter, Request

from app.config import settings
from app.db import run_in_transaction
from app.domains.staff import service
from app.security import current_principal

router = APIRouter(prefix="/staff/v1")


@router.get("/overview")
def overview(request: Request) -> dict[str, Any]:
    p = current_principal(request)
    # The principal check already validated the token; read the assurance level from the same verified claims.
    token = request.headers["authorization"].partition(" ")[2]
    aal = request.app.state.verifier.verify(token).get("aal")

    def work(conn: Any) -> dict[str, Any]:
        service.require_staff(conn, p.account_id, aal, need_mfa=settings.staff_require_mfa)
        return service.overview(conn, p.account_id)
    return run_in_transaction(request.app.state.engine, work)
