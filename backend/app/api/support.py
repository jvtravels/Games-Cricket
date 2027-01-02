"""Support reports, screen 48 (founder decision 2027-01-01): an in-app report stored on the server and read by
staff in the staff console. Always available (no flag); a club is not required. A player reads only their own
reports. Writes follow the Idempotency-Key convention; the report caps are counted in the DB. Message bodies
are never logged."""
from typing import Any

from fastapi import APIRouter, Request, Response
from fastapi.encoders import jsonable_encoder

from app.api.v1 import WRITE_LIMIT, IdemKey
from app.contracts.support import NewSupportReport, SupportReportList, SupportReportOut
from app.core.errors import ApiError, Reason
from app.core.idempotency import raise_if_rejection, run_idempotent
from app.core.ratelimit import hit, hit_read
from app.db import run_in_transaction
from app.domains.support import service
from app.security import CurrentPrincipal

router = APIRouter(prefix="/v1")
READS_PER_MINUTE = 60


@router.post("/support/reports", response_model=SupportReportOut, status_code=201)
def create_report(body: NewSupportReport, request: Request, response: Response, p: CurrentPrincipal,
                  idempotency_key: IdemKey = None) -> Any:
    # Guests may report too: someone stuck before adding an email still needs a way to ask for help.
    if not idempotency_key:
        raise ApiError(422, Reason.INVALID, "Idempotency-Key header is required.")
    hit(request.app.state.engine, f"write:{p.account_id}", WRITE_LIMIT, 60)

    def work(c: Any) -> tuple[int, dict[str, Any], bool]:
        return run_idempotent(
            c, principal=p.account_id, operation="POST /v1/support/reports", key=idempotency_key,
            request=body.model_dump(mode="json"),
            handler=lambda: (201, jsonable_encoder(SupportReportOut(**service.create(
                c, p.account_id, body.category, body.message, body.fixture_id, body.subject_club_id,
                body.subject_league_id)))))

    status, payload, replayed = run_in_transaction(request.app.state.engine, work)
    raise_if_rejection(status, payload)
    response.status_code = status
    response.headers["Idempotent-Replayed"] = str(replayed).lower()
    return payload


@router.get("/support/reports/mine", response_model=SupportReportList)
def my_reports(request: Request, p: CurrentPrincipal) -> Any:
    hit_read(f"support:{p.account_id}", READS_PER_MINUTE, 60)
    return run_in_transaction(request.app.state.engine, lambda c: service.mine(c, p.account_id))
