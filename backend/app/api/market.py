"""Market discovery routes: filtered search, watchlist, saved searches. Reads use the club read wrapper;
writes go through the same idempotent, rate-limited path as every other mutation."""
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Query, Request, Response

from app.api.v1 import IdemKey, _idem_write, _with_club
from app.contracts.market import (
    MarketPage,
    MarketQuery,
    NewSavedSearch,
    SavedSearchOut,
    WatchedAuctionOut,
    WatchIn,
    WatchOut,
)
from app.domains.market import discovery as dv
from app.security import CurrentPrincipal

router = APIRouter(prefix="/v1")


@router.get("/market/auctions", response_model=MarketPage)
def market_search(request: Request, p: CurrentPrincipal, q: Annotated[MarketQuery, Query()]) -> Any:
    crit = q.model_dump(exclude={"limit", "cursor"})
    items, nxt, needs = _with_club(request, p, lambda c, me: dv.search(c, me, crit, limit=q.limit, cursor=q.cursor))
    return {"items": items, "next_cursor": nxt, "needs": needs}


@router.put("/market/auctions/{auction_id}/watch", response_model=WatchOut)
def market_watch(auction_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                 body: WatchIn | None = None, idempotency_key: IdemKey = None) -> Any:
    w = body or WatchIn()
    return _idem_write(request, response, p, idempotency_key, f"PUT /v1/market/auctions/{auction_id}/watch",
                       w.model_dump(), lambda c, me: dv.watch(c, me, auction_id, w.ending_alert))


@router.delete("/market/auctions/{auction_id}/watch", response_model=WatchOut)
def market_unwatch(auction_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                   idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"DELETE /v1/market/auctions/{auction_id}/watch",
                       {}, lambda c, me: dv.unwatch(c, me, auction_id))


@router.get("/me/watchlist", response_model=list[WatchedAuctionOut])
def me_watchlist(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, dv.watchlist)


@router.get("/me/saved-searches", response_model=list[SavedSearchOut])
def me_saved(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, dv.saved_searches)


@router.post("/me/saved-searches", response_model=SavedSearchOut, status_code=201)
def me_save_search(body: NewSavedSearch, request: Request, response: Response, p: CurrentPrincipal,
                   idempotency_key: IdemKey = None) -> Any:
    crit = body.criteria.model_dump()
    return _idem_write(request, response, p, idempotency_key, "POST /v1/me/saved-searches",
                       body.model_dump(mode="json"), lambda c, me: dv.save_search(c, me, body.name, crit), ok=201)


@router.delete("/me/saved-searches/{search_id}", response_model=list[SavedSearchOut])
def me_delete_search(search_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                     idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"DELETE /v1/me/saved-searches/{search_id}", {},
                       lambda c, me: dv.delete_search(c, me, search_id))


@router.post("/me/saved-searches/{search_id}/seen", response_model=SavedSearchOut)
def me_search_seen(search_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                   idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/me/saved-searches/{search_id}/seen", {},
                       lambda c, me: dv.mark_seen(c, me, search_id))
