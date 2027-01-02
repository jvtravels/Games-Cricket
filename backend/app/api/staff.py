import logging
from collections.abc import Callable
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Header, Query, Request
from fastapi.encoders import jsonable_encoder
from sqlalchemy import Connection, text

from app.config import settings
from app.contracts.moderation import (
    ModClubList,
    ModerationActionOut,
    ModerationIn,
    ModLeagueList,
    SuspendIn,
)
from app.contracts.support import StaffSupportReport, StaffSupportReportList
from app.core import ratelimit
from app.core.errors import ApiError, Reason
from app.core.idempotency import raise_if_rejection, run_idempotent
from app.db import run_in_transaction
from app.domains.ads import integrity as ad_integrity
from app.domains.moderation import service as moderation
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


# ---- moderation (flag `moderation`; writes need the moderator role) ------------------------------------------

def _moderation_on(conn: Connection) -> None:
    on = conn.execute(text("select coalesce((select enabled from feature_flags where name='moderation'),false)")
                      ).scalar_one()
    if not on:
        raise _Denied(ApiError(404, Reason.NOT_FOUND, "Not found."))


def _mod_read[T](request: Request, fn: Callable[[Connection, UUID], T]) -> T:
    def work(conn: Connection, account: UUID, _role: str, _aal: str | None) -> T:
        _moderation_on(conn)
        return fn(conn, account)
    return _guarded(request, work, need_mfa=settings.staff_require_mfa)


def _mod_write(request: Request, key: str | None, op: str, target: UUID, body: ModerationIn,
               fn: Callable[[Connection, UUID], dict[str, Any]],
               gate: Callable[[Connection], None] | None = None) -> Any:
    """One moderator action. The Idempotency-Key (scoped to this staff account and operation, bound to the target
    and body) makes a retried click return the first result instead of adding a second strike."""
    if not key:
        raise ApiError(422, Reason.INVALID, "Idempotency-Key header is required.")

    def work(conn: Connection, account: UUID, role: str, _aal: str | None) -> tuple[int, dict[str, Any], bool]:
        (gate or _moderation_on)(conn)
        if role != "moderator":
            raise ApiError(403, Reason.FORBIDDEN, "Moderator role needed.")
        return run_idempotent(
            conn, principal=account, operation=op, key=key,
            request={"target": str(target), **body.model_dump(mode="json")},
            handler=lambda: (200, jsonable_encoder(ModerationActionOut(**fn(conn, account)))))
    status, payload, _replayed = _guarded(request, work, need_mfa=settings.staff_require_mfa)
    raise_if_rejection(status, payload)
    return payload


Q = Query(min_length=2, max_length=40)


@router.get("/moderation/clubs", response_model=ModClubList)
def moderation_clubs(request: Request, q: str = Q) -> Any:
    """Find clubs by name, with the owner's account status and recent strikes. Audited."""
    return _mod_read(request, lambda c, staff: moderation.search_clubs(c, staff, q))


@router.get("/moderation/leagues", response_model=ModLeagueList)
def moderation_leagues(request: Request, q: str = Q) -> Any:
    return _mod_read(request, lambda c, staff: moderation.search_leagues(c, staff, q))


IdemKey = Header(default=None, alias="Idempotency-Key", max_length=128)


@router.post("/moderation/clubs/{club_id}/rename", response_model=ModerationActionOut)
def moderation_club_rename(club_id: UUID, body: ModerationIn, request: Request, key: str | None = IdemKey) -> Any:
    """Rename a club to a neutral name ("Club 1a2b3c"). A strike for the owner, who may then pick a new name once."""
    return _mod_write(request, key, "POST /staff/v1/moderation/clubs/rename", club_id, body,
                      lambda c, staff: moderation.rename_club(c, staff, club_id, body.reason, body.report_id))


@router.post("/moderation/leagues/{league_id}/rename", response_model=ModerationActionOut)
def moderation_league_rename(league_id: UUID, body: ModerationIn, request: Request,
                             key: str | None = IdemKey) -> Any:
    return _mod_write(request, key, "POST /staff/v1/moderation/leagues/rename", league_id, body,
                      lambda c, staff: moderation.rename_league(c, staff, league_id, body.reason, body.report_id))


@router.post("/moderation/leagues/{league_id}/unlist", response_model=ModerationActionOut)
def moderation_league_unlist(league_id: UUID, body: ModerationIn, request: Request,
                             key: str | None = IdemKey) -> Any:
    """Make a league private: it leaves public listings; members keep playing."""
    return _mod_write(request, key, "POST /staff/v1/moderation/leagues/unlist", league_id, body,
                      lambda c, staff: moderation.unlist_league(c, staff, league_id, body.reason, body.report_id))


@router.post("/moderation/accounts/{account_id}/suspend", response_model=ModerationActionOut)
def moderation_suspend(account_id: UUID, body: SuspendIn, request: Request, key: str | None = IdemKey) -> Any:
    """Suspend an account after repeated strikes (policy mod-v1), or at once when marked severe."""
    return _mod_write(request, key, "POST /staff/v1/moderation/accounts/suspend", account_id, body,
                      lambda c, staff: moderation.suspend(c, staff, account_id, body.reason, body.severe,
                                                          body.report_id))


@router.post("/moderation/accounts/{account_id}/unsuspend", response_model=ModerationActionOut)
def moderation_unsuspend(account_id: UUID, body: ModerationIn, request: Request, key: str | None = IdemKey) -> Any:
    return _mod_write(request, key, "POST /staff/v1/moderation/accounts/unsuspend", account_id, body,
                      lambda c, staff: moderation.unsuspend(c, staff, account_id, body.reason, body.report_id))


# ---- ad integrity (policy adint-v1). Reads for any staff role; blocking needs the moderator role. Not tied to the
# moderation flag: a farm must be stoppable whenever rewarded video is on. ------------------------------------------

def _no_gate(_conn: Connection) -> None:
    return None


@router.get("/ads/overview")
def ads_overview(request: Request) -> Any:
    """Rewarded video totals against the daily ceilings, risk events and the busiest networks and clubs. Networks
    show only a short hash prefix. Audited."""
    return _as_staff(request, ad_integrity.staff_overview)


@router.post("/ads/accounts/{account_id}/block", response_model=ModerationActionOut)
def ads_block(account_id: UUID, body: ModerationIn, request: Request, key: str | None = IdemKey) -> Any:
    """Stop an account earning from rewarded videos. Recorded in moderation_actions and staff_audit."""
    return _mod_write(request, key, "POST /staff/v1/ads/accounts/block", account_id, body,
                      lambda c, staff: moderation.ads_block(c, staff, account_id, body.reason, body.report_id),
                      gate=_no_gate)


@router.post("/ads/accounts/{account_id}/unblock", response_model=ModerationActionOut)
def ads_unblock(account_id: UUID, body: ModerationIn, request: Request, key: str | None = IdemKey) -> Any:
    return _mod_write(request, key, "POST /staff/v1/ads/accounts/unblock", account_id, body,
                      lambda c, staff: moderation.ads_unblock(c, staff, account_id, body.reason, body.report_id),
                      gate=_no_gate)
