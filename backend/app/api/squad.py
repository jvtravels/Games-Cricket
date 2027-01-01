"""Squad management routes: analysis and recommended XI (read), saved line-ups and per-league line-ups
(idempotent, rate-limited writes under the club lock)."""
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Query, Request, Response

from app.api.v1 import IdemKey, _idem_write, _with_club
from app.contracts.squad import (
    ApplyPreset,
    AssignLeague,
    EditPreset,
    NewPreset,
    PresetList,
    PresetOut,
    SquadAnalysis,
)
from app.contracts.v1 import LineupOut
from app.domains.squad import analysis as an
from app.domains.squad import presets as pr
from app.security import CurrentPrincipal

router = APIRouter(prefix="/v1")


@router.get("/club/squad/analysis", response_model=SquadAnalysis)
def squad_analysis(request: Request, p: CurrentPrincipal,
                   variant: Annotated[Literal["balanced", "spin", "pace"], Query()] = "balanced") -> Any:
    return _with_club(request, p, lambda c, me: an.analysis(c, me, variant))


@router.get("/club/lineups", response_model=PresetList)
def lineups(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, pr.list_presets)


@router.post("/club/lineups", response_model=PresetOut, status_code=201)
def lineup_save(body: NewPreset, request: Request, response: Response, p: CurrentPrincipal,
                idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, "POST /v1/club/lineups", body.model_dump(mode="json"),
                       lambda c, me: pr.create_preset(c, me, body.name, body.xi, body.bench), ok=201)


@router.patch("/club/lineups/{preset_id}", response_model=PresetOut)
def lineup_edit(preset_id: UUID, body: EditPreset, request: Request, response: Response, p: CurrentPrincipal,
                idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"PATCH /v1/club/lineups/{preset_id}",
                       body.model_dump(mode="json"),
                       lambda c, me: pr.update_preset(c, me, preset_id, body.name, body.xi, body.bench))


@router.delete("/club/lineups/{preset_id}", response_model=PresetList)
def lineup_delete(preset_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                  idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"DELETE /v1/club/lineups/{preset_id}", {},
                       lambda c, me: pr.delete_preset(c, me, preset_id))


@router.post("/club/lineups/{preset_id}/apply", response_model=LineupOut)
def lineup_apply(preset_id: UUID, body: ApplyPreset, request: Request, response: Response, p: CurrentPrincipal,
                 idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/club/lineups/{preset_id}/apply",
                       body.model_dump(mode="json"),
                       lambda c, me: pr.apply_preset(c, me, preset_id, body.expected_roster_version))


@router.put("/club/leagues/{league_id}/lineup", response_model=PresetList)
def league_lineup(league_id: UUID, body: AssignLeague, request: Request, response: Response, p: CurrentPrincipal,
                  idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"PUT /v1/club/leagues/{league_id}/lineup",
                       body.model_dump(mode="json"),
                       lambda c, me: pr.assign_league(c, me, league_id, body.preset_id))
