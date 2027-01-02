"""Player career reads: a player's career, the retired archive and a season's awards. Read only: every
career row is written by the server inside the match and season transactions."""
from datetime import datetime
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Query, Request
from sqlalchemy import Connection

from app.api.v1 import _with_club
from app.contracts.careers import CareerOut, ClubFormOut, PlayerFormOut, RetiredPage, SeasonAward
from app.domains.leagues import service as lg
from app.domains.players import career, form
from app.security import CurrentPrincipal

router = APIRouter(prefix="/v1")


@router.get("/players/{player_id}/career", response_model=CareerOut)
def player_career(player_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lambda c, _me: career.player_career(c, player_id))


@router.get("/players/{player_id}/form", response_model=PlayerFormOut)
def player_form(player_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    """Form from public match facts (same visibility as the career page)."""
    return _with_club(request, p, lambda c, _me: form.player_form(c, player_id))


@router.get("/club/form", response_model=ClubFormOut)
def club_form(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lambda c, me: form.club_form(c, me))


@router.get("/retired-players", response_model=RetiredPage)
def retired_players(request: Request, p: CurrentPrincipal,
                    q: Annotated[str | None, Query(min_length=2, max_length=40)] = None,
                    before: datetime | None = None,
                    limit: Annotated[int, Query(ge=1, le=50)] = 20) -> Any:
    return _with_club(request, p, lambda c, _me: career.retired(c, q, limit, before))


@router.get("/seasons/{season_id}/awards", response_model=list[SeasonAward])
def season_awards(season_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    def go(c: Connection, me: UUID) -> Any:
        lg.get_season(c, me, season_id)  # same visibility as the season's standings
        return career.season_awards(c, season_id)
    return _with_club(request, p, go)
