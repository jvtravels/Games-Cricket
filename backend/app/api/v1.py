from datetime import UTC, datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Header, Query, Request, Response
from fastapi.encoders import jsonable_encoder
from sqlalchemy import Connection, text

from app.config import settings
from app.contracts.moderation import OwnRenameIn, OwnRenameOut
from app.contracts.v1 import (
    AdCallback,
    AdOfferIn,
    AdsConsentIn,
    AdultConfirmIn,
    AgeConfirmationIn,
    AgeConfirmationOut,
    AuctionInsight,
    AuctionOut,
    BidOut,
    BracketItem,
    CalendarItem,
    ClubHit,
    ClubOut,
    ClubPublicOut,
    CompareOut,
    ConditionsRules,
    CounterTrade,
    CountryIn,
    CountryItem,
    CountryOut,
    CreateClub,
    CreatePlaybook,
    DailyClaimOut,
    DailyStatus,
    DeleteAccount,
    DeleteOut,
    DeletionState,
    DeskOut,
    EditSeason,
    FastForwardOut,
    FixtureOut,
    FriendActionOut,
    FriendRequestIn,
    FriendsOut,
    GrantClaimOut,
    GrantStatus,
    GuestNotice,
    IdentityIn,
    IdentityOut,
    InboxOut,
    JoinInvite,
    LeagueInviteAction,
    LeagueInviteIn,
    LeagueInvitesOut,
    LeaveOut,
    LegalAcceptIn,
    LineupOut,
    LiveView,
    MarketTrends,
    MarkRead,
    MatchAnalysis,
    MatchCommand,
    MatchCommandOut,
    MatchHistoryItem,
    Me,
    NameCheck,
    NewLeague,
    NewListing,
    NewTradeOffer,
    NotificationPrefs,
    NotificationPrefsPatch,
    OppositionReportOut,
    PlaceBid,
    PlaybookHistory,
    PlaybookOut,
    PlaybooksOut,
    PlayerCompareOut,
    PlayerHistoryOut,
    PlayerOut,
    PlayerProfileOut,
    PlayNow,
    PrivacyState,
    ProfileOut,
    PutLineup,
    PutTactics,
    RegionIn,
    RegionOut,
    ReleaseOut,
    ReleasePlayer,
    Roster,
    Scorecard,
    ScoutOut,
    ScoutSignOut,
    ScoutTripIn,
    ScoutTripOut,
    SeasonMember,
    SeasonOut,
    ShopBuyOut,
    ShopEquipOut,
    ShopOut,
    StandingRow,
    TacticsOut,
    TossChoice,
    TossOut,
    TradeOut,
    TrainIn,
    TrainingState,
    TrainOut,
    TransferReview,
    TutorialOut,
    TypicalPrice,
    UpdatePlaybook,
    Wallet,
    WalletTxPage,
    WatchView,
)
from app.core.errors import ApiError, Reason
from app.core.idempotency import raise_if_rejection, run_idempotent
from app.core.ratelimit import hit, hit_read
from app.core.regions import is_country, is_currency
from app.db import lock_resources, run_in_transaction
from app.domains.accounts import consent
from app.domains.accounts.guest_release import guest_notice
from app.domains.accounts.privacy import (
    cancel_deletion,
    deletion_state,
    export_data,
    request_deletion,
)
from app.domains.ads import integrity as ad_integrity
from app.domains.ads import rewards as ads
from app.domains.clubs import countries
from app.domains.clubs import playbooks as pbk
from app.domains.clubs.inbox import inbox as inbox_view
from app.domains.clubs.inbox import mark_read as inbox_read
from app.domains.clubs.inbox import preferences as notif_prefs
from app.domains.clubs.inbox import set_preferences as notif_set_prefs
from app.domains.clubs.public import public_profile
from app.domains.clubs.service import create_club, name_check, rename_after_moderation
from app.domains.clubs.tactics import get_tactics, put_tactics
from app.domains.friends import service as friends
from app.domains.home.desk import desk as home_desk
from app.domains.identity import service as identity
from app.domains.leagues import invites as league_invites
from app.domains.leagues import schedule as sch
from app.domains.leagues import season_run as sr
from app.domains.leagues import service as lg
from app.domains.market import auctions as mk
from app.domains.market import history as mk_history
from app.domains.market import insight as mk_insight
from app.domains.market import trades as tr
from app.domains.match import analysis as match_analysis
from app.domains.match import conditions as match_conditions
from app.domains.match import live as lm
from app.domains.opposition.report import report as opposition_report
from app.domains.players.profile import player_profile
from app.domains.players.release import release_player, search_clubs
from app.domains.players.starter import set_lineup
from app.domains.players.training import train_player, training_state
from app.domains.progress import service as progress
from app.domains.scouting import service as scouting
from app.domains.shop import service as shop
from app.domains.squad import overseas
from app.domains.wallet import daily, grants
from app.domains.wallet import history as wallet_history
from app.security import CurrentPrincipal, DeletingPrincipal

router = APIRouter(prefix="/v1")
IdemKey = Annotated[str | None, Header(alias="Idempotency-Key", min_length=8, max_length=128)]


def _club(conn: Any, account_id: Any) -> ClubOut | None:
    r = conn.execute(text("select id,name,city,version,country,rename_allowed,manager_name from clubs where account_id=:a"),
                     {"a": account_id}).one_or_none()
    return ClubOut(id=r.id, name=r.name, city=r.city, version=r.version, country=r.country,
                   rename_allowed=r.rename_allowed, manager_name=r.manager_name) if r else None


@router.get("/me", response_model=Me)
def me(request: Request, p: CurrentPrincipal) -> Me:
    def work(c: Any) -> Me:
        a = c.execute(text("select age_confirmed_at is not null as confirmed, country, currency from accounts "
                           "where id=:a"), {"a": p.account_id}).one()
        n = guest_notice(c, p.account_id)
        return Me(account_id=p.account_id, status=p.status, club=_club(c, p.account_id),
                  guest_notice=GuestNotice(**n) if n else None, age_confirmed=bool(a.confirmed),
                  country=a.country, currency=a.currency, legal_accepted=consent.legal_accepted(c, p.account_id))
    return run_in_transaction(request.app.state.engine, work)


AGE_POLICY = "min-age-13-v1"  # RELEASE_GATES decision 4; a new rule gets a new policy id


@router.post("/me/age-confirmation", response_model=AgeConfirmationOut)
def post_age_confirmation(body: AgeConfirmationIn, request: Request, p: CurrentPrincipal) -> Any:
    """Record the minimum-age confirmation once (database clock). Repeats return the first record unchanged, so no
    Idempotency-Key is needed. Works for guests: it carries no value and affects nobody else."""
    hit(request.app.state.engine, f"write:{p.account_id}", WRITE_LIMIT, 60)

    def work(c: Any) -> AgeConfirmationOut:
        c.execute(text("update accounts set age_confirmed_at=now(), age_policy=:pol, version=version+1, updated_at=now() "
                       "where id=:a and age_confirmed_at is null"), {"a": p.account_id, "pol": AGE_POLICY})
        if body.legal_version is not None:
            consent.accept_legal(c, p.account_id, body.legal_version)
        r = c.execute(text("select age_confirmed_at, age_policy from accounts where id=:a"),
                      {"a": p.account_id}).one()
        return AgeConfirmationOut(age_confirmed_at=r.age_confirmed_at, age_policy=r.age_policy)
    return run_in_transaction(request.app.state.engine, work)


@router.put("/me/region", response_model=RegionOut)
def put_region(body: RegionIn, request: Request, p: CurrentPrincipal) -> Any:
    """Set the player's country and display currency (region-v1). Setting the same value twice is harmless, so no
    Idempotency-Key is needed. Display only: it never touches the purse, the ledger or any other club."""
    if not is_country(body.country):
        raise ApiError(422, Reason.INVALID, "Pick a country from the list.")
    if not is_currency(body.currency):
        raise ApiError(422, Reason.INVALID, "Pick a currency from the list.")
    hit(request.app.state.engine, f"write:{p.account_id}", WRITE_LIMIT, 60)

    def work(c: Any) -> RegionOut:
        c.execute(text("update accounts set country=:co, currency=:cu, version=version+1, updated_at=now() "
                       "where id=:a and (country is distinct from :co or currency is distinct from :cu)"),
                  {"a": p.account_id, "co": body.country, "cu": body.currency})
        return RegionOut(country=body.country, currency=body.currency)
    return run_in_transaction(request.app.state.engine, work)


@router.get("/clubs/name-check", response_model=NameCheck)
def get_name_check(request: Request, p: CurrentPrincipal, name: Annotated[str, Query(min_length=1, max_length=64)]) -> Any:
    hit(request.app.state.engine, f"name_check:{p.account_id}", NAME_CHECK_LIMIT, 60)
    return run_in_transaction(request.app.state.engine, lambda c: name_check(c, name))


@router.post("/clubs", response_model=ClubOut, status_code=201)
def post_club(body: CreateClub, request: Request, response: Response, p: CurrentPrincipal,
              idempotency_key: IdemKey = None) -> Any:
    if not idempotency_key:
        raise ApiError(422, Reason.INVALID, "Idempotency-Key header is required.")
    if body.country is not None and not is_country(body.country):
        raise ApiError(422, Reason.INVALID, "Pick a country from the list.")

    hit(request.app.state.engine, f"club_create:{p.account_id}", CLUB_CREATE_LIMIT, 3600)

    def work(c: Any) -> tuple[int, dict[str, Any], bool]:
        return run_idempotent(
            c, principal=p.account_id, operation="POST /v1/clubs", key=idempotency_key,
            request=body.model_dump(exclude_none=True),  # without a country: same hash as before it existed
            handler=lambda: (201, jsonable_encoder(
                create_club(c, p.account_id, body.name, body.city, body.country, body.manager_name))))

    status, payload, replayed = run_in_transaction(request.app.state.engine, work)
    raise_if_rejection(status, payload)
    response.status_code = status
    response.headers["Idempotent-Replayed"] = str(replayed).lower()
    return payload


@router.post("/clubs/me/name", response_model=OwnRenameOut)
def post_own_club_name(body: OwnRenameIn, request: Request, response: Response, p: CurrentPrincipal,
                       idempotency_key: IdemKey = None) -> Any:
    """Choose a new club name once after a moderator renamed the club (409 otherwise). Same rules as sign-up."""
    return _idem_write(request, response, p, idempotency_key, "POST /v1/clubs/me/name", body.model_dump(),
                       lambda c, club: rename_after_moderation(c, club, body.name))


@router.get("/wallet", response_model=Wallet)
def wallet(request: Request, p: CurrentPrincipal) -> Wallet:
    def work(c: Any) -> Wallet:
        rows = c.execute(text(
            "select la.currency, la.kind, la.balance from ledger_accounts la "
            "join clubs cl on cl.id = la.club_id where cl.account_id=:a"), {"a": p.account_id}).all()
        if not rows:
            raise ApiError(404, Reason.NOT_FOUND, "No club yet.")
        b = {(r.currency, r.kind): int(r.balance) for r in rows}
        return Wallet(purse_available=b[("purse", "available")], purse_reserved=b[("purse", "escrow")],
                      coins_available=b[("coins", "available")], coins_reserved=b[("coins", "escrow")],
                      server_time=datetime.now(UTC))
    return run_in_transaction(request.app.state.engine, work)


@router.get("/wallet/transactions", response_model=WalletTxPage)
def wallet_transactions(request: Request, p: CurrentPrincipal,
                        currency: Literal["purse", "coins"] | None = None,
                        limit: Annotated[int, Query(ge=1, le=50)] = 20,
                        cursor: Annotated[str | None, Query(max_length=200)] = None) -> Any:
    return _with_club(request, p, lambda c, me: wallet_history.transactions(c, me, currency, limit, cursor))


def _my_club_id(c: Any, account_id: Any) -> Any:
    r = c.execute(text("select id, roster_version from clubs where account_id=:a"),
                  {"a": account_id}).one_or_none()
    if r is None:
        raise ApiError(404, Reason.NOT_FOUND, "No club yet.")
    return r


@router.get("/club/roster", response_model=Roster)
def roster(request: Request, p: CurrentPrincipal) -> Roster:
    def work(c: Any) -> Roster:
        club = _my_club_id(c, p.account_id)
        rows = c.execute(text(
            "select id,name,role,age,rating,potential,batting,bowling,fielding,pace_handling,"
            "spin_handling,power,accuracy,composure,nationality, (not nontradable and (starter_lock_until is null "
            "or starter_lock_until <= now())) as tradable from players "
            "where club_id=:c and status='owned' order by rating desc, id"), {"c": club.id}).mappings().all()
        return Roster(roster_version=club.roster_version, players=[PlayerOut(**r) for r in rows])
    return run_in_transaction(request.app.state.engine, work)


@router.get("/club/lineup", response_model=LineupOut)
def lineup(request: Request, p: CurrentPrincipal) -> LineupOut:
    def work(c: Any) -> LineupOut:
        club = _my_club_id(c, p.account_id)
        rows = c.execute(text("select player_id, kind from lineup_members where club_id=:c "
                              "order by kind desc, ordinal"), {"c": club.id}).all()
        return LineupOut(roster_version=club.roster_version,
                         xi=[r.player_id for r in rows if r.kind == "XI"],
                         bench=[r.player_id for r in rows if r.kind == "bench"])
    return run_in_transaction(request.app.state.engine, work)


@router.put("/club/lineup", response_model=LineupOut)
def put_lineup(body: PutLineup, request: Request, response: Response, p: CurrentPrincipal,
               idempotency_key: IdemKey = None) -> Any:
    if not idempotency_key:
        raise ApiError(422, Reason.INVALID, "Idempotency-Key header is required.")

    def apply(c: Any, club_id: Any) -> tuple[int, dict[str, Any]]:
        row = c.execute(text("select roster_version from clubs where id=:c"), {"c": club_id}).one()
        if row.roster_version != body.expected_roster_version:
            raise ApiError(409, Reason.STALE_VERSION, "Your squad changed. Reload and try again.",
                           details={"roster_version": row.roster_version})
        set_lineup(c, club_id, body.xi, body.bench)
        v = c.execute(text("update clubs set roster_version=roster_version+1 where id=:c "
                           "returning roster_version"), {"c": club_id}).scalar_one()
        return 200, jsonable_encoder(LineupOut(roster_version=v, xi=body.xi, bench=body.bench))

    def work(c: Any) -> tuple[int, dict[str, Any], bool]:
        club = _my_club_id(c, p.account_id)
        lock_resources(c, [("club", str(club.id))])
        return run_idempotent(c, principal=p.account_id, operation="PUT /v1/club/lineup",
                              key=idempotency_key, request=body.model_dump(mode="json"),
                              handler=lambda: apply(c, club.id))

    status, payload, replayed = run_in_transaction(request.app.state.engine, work)
    raise_if_rejection(status, payload)
    response.status_code = status
    response.headers["Idempotent-Replayed"] = str(replayed).lower()
    return payload


@router.get("/players/{player_id}/training", response_model=TrainingState)
def get_training(player_id: UUID, request: Request, p: CurrentPrincipal) -> TrainingState:
    def work(c: Any) -> TrainingState:
        club = _my_club_id(c, p.account_id)
        return TrainingState(**training_state(c, club.id, player_id))
    return run_in_transaction(request.app.state.engine, work)


@router.post("/players/{player_id}/train", response_model=TrainOut)
def post_train(player_id: UUID, body: TrainIn, request: Request, response: Response,
               p: CurrentPrincipal, idempotency_key: IdemKey = None) -> Any:
    if not idempotency_key:
        raise ApiError(422, Reason.INVALID, "Idempotency-Key header is required.")

    def work(c: Any) -> tuple[int, dict[str, Any], bool]:
        club = _my_club_id(c, p.account_id)
        lock_resources(c, [("club", str(club.id))])
        return run_idempotent(
            c, principal=p.account_id, operation=f"POST /v1/players/{player_id}/train",
            key=idempotency_key, request=body.model_dump(),
            handler=lambda: (200, jsonable_encoder(
                TrainOut(**train_player(c, club.id, player_id, body.skill)))))

    status, payload, replayed = run_in_transaction(request.app.state.engine, work)
    raise_if_rejection(status, payload)
    response.status_code = status
    response.headers["Idempotent-Replayed"] = str(replayed).lower()
    return payload


def _with_club(request: Request, p: Any, fn: Any) -> Any:
    # Club-scoped reads: per-instance, best-effort limiter (no row written per read). Writes use _idem_write,
    # which keeps the globally enforced PostgreSQL counter.
    hit_read(f"api:{p.account_id}", ACCOUNT_LIMIT, 60)

    def work(c: Any) -> Any:
        club = _my_club_id(c, p.account_id)
        return fn(c, club.id)
    return run_in_transaction(request.app.state.engine, work)


# GET /v1/market/auctions (search with filters and sorting) lives in app/api/market.py.


@router.get("/market/typical-price", response_model=TypicalPrice)
def market_typical_price(player_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lambda c, me: mk.typical_price(c, player_id))


@router.get("/market/auctions/{auction_id}/insight", response_model=AuctionInsight)
def market_insight(auction_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lambda c, me: mk_insight.auction_insight(c, me, auction_id))


@router.get("/market/trends", response_model=MarketTrends)
def market_trends(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lambda c, me: mk_insight.trends(c))


@router.get("/players/compare", response_model=PlayerCompareOut)
def players_compare(request: Request, p: CurrentPrincipal,
                    ids: Annotated[str, Query(min_length=36, max_length=120)]) -> Any:
    try:
        parsed = [UUID(x) for x in ids.split(",")]
    except ValueError:
        raise ApiError(422, Reason.INVALID, "ids must be 2 or 3 player ids.") from None
    if not 2 <= len(parsed) <= 3 or len(set(parsed)) != len(parsed):
        raise ApiError(422, Reason.INVALID, "Compare 2 or 3 different players.")
    return _with_club(request, p, lambda c, me: mk_insight.compare(c, me, parsed))


@router.get("/me/transfer-review", response_model=TransferReview)
def transfer_review(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lambda c, me: mk_insight.transfer_review(c, me))


@router.get("/players/{player_id}/profile", response_model=PlayerProfileOut)
def player_profile_get(player_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lambda c, me: player_profile(c, me, player_id))


@router.get("/players/{player_id}/history", response_model=PlayerHistoryOut)
def player_history(player_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lambda c, me: mk_history.player_history(c, player_id))


@router.get("/market/auctions/{auction_id}", response_model=AuctionOut)
def market_get(auction_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lambda c, me: mk.get_auction(c, me, auction_id))


@router.get("/me/bids", response_model=list[AuctionOut])
def me_bids(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, mk.my_bids)


@router.get("/me/listings", response_model=list[AuctionOut])
def me_listings(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, mk.my_listings)


NAME_CHECK_LIMIT = 60  # availability checks per account per minute
CLUB_CREATE_LIMIT = 20  # club-create attempts per account per hour
ACCOUNT_LIMIT = 600  # club-scoped reads per account per minute, per API instance (best effort)
WRITE_LIMIT = 120  # mutations per account per minute
SEARCH_LIMIT = 30  # directory searches per account per minute


# Guests (anonymous sessions) may only do things that carry no value and affect nobody else. Everything
# else is refused, so a new route is closed to guests until it is added here on purpose.
GUEST_OPS = ("PUT /v1/club/tactics", "POST /v1/inbox/read", "PUT /v1/club/identity", "PUT /v1/club/country",
             "POST /v1/clubs/me/name")


def _guest_allowed(op: str) -> bool:
    # Playbooks carry no value and affect nobody else, like tactics; their routes carry the playbook id.
    return op in GUEST_OPS or op.split(" ", 1)[-1].startswith("/v1/club/playbooks")


def _idem_write(request: Request, response: Response, p: Any, key: str | None, op: str,
                body: Any, fn: Any, ok: int = 200) -> Any:
    if not key:
        raise ApiError(422, Reason.INVALID, "Idempotency-Key header is required.")
    if getattr(p, "is_guest", False) and not _guest_allowed(op):
        raise ApiError(403, Reason.GUEST_RESTRICTED,
                       "Add an email to keep your club and unlock this. Guests can look around and set tactics.")
    hit(request.app.state.engine, f"write:{p.account_id}", WRITE_LIMIT, 60)

    def work(c: Any) -> tuple[int, dict[str, Any], bool]:
        club = _my_club_id(c, p.account_id)
        return run_idempotent(c, principal=p.account_id, operation=op, key=key,
                              request=body, handler=lambda: (ok, jsonable_encoder(fn(c, club.id))))

    for _ in range(4):
        try:
            status, payload, replayed = run_in_transaction(request.app.state.engine, work)
            break
        except mk.LockSetChanged:
            continue
    else:
        raise ApiError(503, Reason.RETRYABLE, "Busy. Please retry.", retryable=True)
    raise_if_rejection(status, payload)
    response.status_code = status
    response.headers["Idempotent-Replayed"] = str(replayed).lower()
    return payload


@router.post("/market/auctions", response_model=AuctionOut, status_code=201)
def market_list_player(body: NewListing, request: Request, response: Response, p: CurrentPrincipal,
                       idempotency_key: IdemKey = None) -> Any:
    def fn(c: Any, club_id: Any) -> dict[str, Any]:
        made = mk.create_listing(c, club_id, body.player_id, body.reserve_lakh, body.duration_hours,
                               body.buy_now_lakh)
        return mk.get_auction(c, club_id, made["id"])
    return _idem_write(request, response, p, idempotency_key, "POST /v1/market/auctions",
                       body.model_dump(mode="json"), fn, ok=201)


@router.post("/market/auctions/{auction_id}/bids", response_model=BidOut)
def market_bid(auction_id: UUID, body: PlaceBid, request: Request, response: Response,
               p: CurrentPrincipal, idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key,
                       f"POST /v1/market/auctions/{auction_id}/bids", body.model_dump(),
                       lambda c, club_id: mk.place_bid(c, club_id, auction_id, body.max_lakh))


@router.post("/market/auctions/{auction_id}/cancel", response_model=AuctionOut)
def market_cancel(auction_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                  idempotency_key: IdemKey = None) -> Any:
    def fn(c: Any, club_id: Any) -> dict[str, Any]:
        mk.cancel_listing(c, club_id, auction_id)
        return mk.get_auction(c, club_id, auction_id)
    return _idem_write(request, response, p, idempotency_key,
                       f"POST /v1/market/auctions/{auction_id}/cancel", {}, fn)


@router.post("/market/auctions/{auction_id}/buy-now", response_model=AuctionOut)
def market_buy_now(auction_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                   idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key,
                       f"POST /v1/market/auctions/{auction_id}/buy-now", {},
                       lambda c, club_id: mk.buy_now(c, club_id, auction_id))


@router.get("/trades", response_model=list[TradeOut])
def trades_list(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, tr.list_offers)


@router.get("/trades/{offer_id}", response_model=TradeOut)
def trades_get(offer_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lambda c, me: tr.get_offer(c, me, offer_id))


@router.post("/trades", response_model=TradeOut, status_code=201)
def trades_offer(body: NewTradeOffer, request: Request, response: Response, p: CurrentPrincipal,
                 idempotency_key: IdemKey = None) -> Any:
    def fn(c: Any, me: Any) -> dict[str, Any]:
        oid = tr.create_offer(c, me, body.to_club_id, body.give_player_ids, body.get_player_ids,
                              body.topup_lakh)
        return tr.get_offer(c, me, oid)
    return _idem_write(request, response, p, idempotency_key, "POST /v1/trades", body.model_dump(mode="json"), fn, ok=201)


@router.post("/trades/{offer_id}/accept", response_model=TradeOut)
def trades_accept(offer_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                  idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/trades/{offer_id}/accept", {},
                       lambda c, me: tr.accept(c, me, offer_id))


@router.post("/trades/{offer_id}/decline", response_model=TradeOut)
def trades_decline(offer_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                   idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/trades/{offer_id}/decline", {},
                       lambda c, me: tr.decline(c, me, offer_id))


@router.post("/trades/{offer_id}/cancel", response_model=TradeOut)
def trades_cancel(offer_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                  idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/trades/{offer_id}/cancel", {},
                       lambda c, me: tr.cancel(c, me, offer_id))


@router.post("/trades/{offer_id}/counter", response_model=TradeOut, status_code=201)
def trades_counter(offer_id: UUID, body: CounterTrade, request: Request, response: Response,
                   p: CurrentPrincipal, idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/trades/{offer_id}/counter",
                       body.model_dump(mode="json"),
                       lambda c, me: tr.counter(c, me, offer_id, body.give_player_ids,
                                                body.get_player_ids, body.topup_lakh), ok=201)


@router.get("/clubs/search", response_model=list[ClubHit])
def clubs_search(request: Request, p: CurrentPrincipal, q: Annotated[str, Query(max_length=32)]) -> Any:
    hit(request.app.state.engine, f"search:{p.account_id}", SEARCH_LIMIT, 60)
    return _with_club(request, p, lambda c, me: search_clubs(c, me, q))


@router.get("/clubs/{club_id}/public", response_model=ClubPublicOut)
def club_public(club_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    """Any club as other managers see it: record, trophies, form, best players. Never money or account data."""
    return _with_club(request, p, lambda c, me: public_profile(c, me, club_id))


@router.get("/clubs/{club_id}/analysis", response_model=OppositionReportOut)
def club_analysis(club_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    """Opposition analysis from public facts and completed matches. Never the club's XI, order, plans or skills."""
    return _with_club(request, p, lambda c, me: opposition_report(c, me, club_id))


@router.get("/clubs/{club_id}/players", response_model=list[PlayerOut])
def club_tradable_players(club_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    """Another club's players that can be asked for in a trade (owned, not starter-locked or non-tradable)."""
    def fn(c: Any, me: UUID) -> Any:
        if club_id == me or c.execute(text("select 1 from clubs where id=:c and released_at is null"),
                                      {"c": club_id}).first() is None:
            raise ApiError(404, Reason.NOT_FOUND, "Club not found.")
        rows = c.execute(text(
            "select id,name,role,age,rating,potential,batting,bowling,fielding,pace_handling,"
            "spin_handling,power,accuracy,composure,nationality, true as tradable from players "
            "where club_id=:c and status='owned' and not nontradable and (starter_lock_until is null "
            "or starter_lock_until <= now()) order by rating desc, id"), {"c": club_id}).mappings().all()
        return [PlayerOut(**r) for r in rows]
    return _with_club(request, p, fn)


@router.post("/club/players/{player_id}/release", response_model=ReleaseOut)
def player_release(player_id: UUID, body: ReleasePlayer, request: Request, response: Response,
                   p: CurrentPrincipal, idempotency_key: IdemKey = None) -> Any:
    if not body.confirm:
        raise ApiError(422, Reason.INVALID, "Release must be confirmed.")
    return _idem_write(request, response, p, idempotency_key,
                       f"POST /v1/club/players/{player_id}/release", body.model_dump(),
                       lambda c, me: release_player(c, me, player_id))


@router.get("/leagues/discover", response_model=list[SeasonOut])
def leagues_discover(request: Request, p: CurrentPrincipal,
                     limit: Annotated[int, Query(ge=1, le=50)] = 20,
                     offset: Annotated[int, Query(ge=0, le=500)] = 0) -> Any:
    return _with_club(request, p, lambda c, me: lg.discover(c, me, limit, offset))


@router.get("/me/leagues", response_model=list[SeasonOut])
def me_leagues(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lg.my_seasons)


@router.get("/seasons/{season_id}", response_model=SeasonOut)
def season_get(season_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lambda c, me: lg.get_season(c, me, season_id))


@router.get("/seasons/{season_id}/members", response_model=list[SeasonMember])
def season_members(season_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lambda c, me: lg.members(c, me, season_id))


@router.post("/leagues", response_model=SeasonOut, status_code=201)
def league_create(body: NewLeague, request: Request, response: Response, p: CurrentPrincipal,
                  idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, "POST /v1/leagues", body.model_dump(),
                       lambda c, me: lg.create_league(c, me, body.name, body.visibility, body.capacity,
                                                      body.frequency, body.timezone, body.start_minute,
                                                      impact_player=body.impact_player),
                       ok=201)


@router.post("/leagues/play-now", response_model=SeasonOut, status_code=201)
def league_play_now(body: PlayNow, request: Request, response: Response, p: CurrentPrincipal,
                    idempotency_key: IdemKey = None) -> Any:
    hit(request.app.state.engine, f"playnow:{p.account_id}", 6, 3600)
    return _idem_write(request, response, p, idempotency_key, "POST /v1/leagues/play-now", body.model_dump(),
                       lambda c, me: lg.play_now(c, me, body.timezone), ok=201)


@router.post("/seasons/join-invite", response_model=SeasonOut)
def season_join_invite(body: JoinInvite, request: Request, response: Response, p: CurrentPrincipal,
                       idempotency_key: IdemKey = None) -> Any:
    hit(request.app.state.engine, f"invite:{p.account_id}", 10, 60)  # no token guessing
    return _idem_write(request, response, p, idempotency_key, "POST /v1/seasons/join-invite",
                       {"token_sha": lg._hash(body.token)}, lambda c, me: lg.join_invite(c, me, body.token))


@router.post("/seasons/{season_id}/join", response_model=SeasonOut)
def season_join(season_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/seasons/{season_id}/join", {},
                       lambda c, me: lg.join_public(c, me, season_id))


@router.post("/seasons/{season_id}/leave", response_model=LeaveOut)
def season_leave(season_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                 idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/seasons/{season_id}/leave", {},
                       lambda c, me: lg.leave(c, me, season_id))


@router.post("/seasons/{season_id}/invites/rotate", response_model=SeasonOut)
def season_rotate(season_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                  idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key,
                       f"POST /v1/seasons/{season_id}/invites/rotate", {},
                       lambda c, me: lg.rotate_invite(c, me, season_id))


@router.patch("/seasons/{season_id}", response_model=SeasonOut)
def season_patch(season_id: UUID, body: EditSeason, request: Request, response: Response,
                 p: CurrentPrincipal, idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"PATCH /v1/seasons/{season_id}",
                       body.model_dump(),
                       lambda c, me: lg.update_season(c, me, season_id, name=body.name,
                                                      capacity=body.capacity, frequency=body.frequency,
                                                      tz=body.timezone, start_minute=body.start_minute))


@router.get("/seasons/{season_id}/fixtures", response_model=list[FixtureOut])
def season_fixtures(season_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    def go(c: Connection, me: UUID) -> Any:
        lg.get_season(c, me, season_id)  # visibility check (404 for private non-members)
        return sch.fixtures_for(c, season_id)
    return _with_club(request, p, go)


@router.get("/rules/conditions", response_model=ConditionsRules)
def conditions_rules(request: Request, p: CurrentPrincipal) -> Any:
    """Published pitch and toss rules: the same text for every manager."""
    return run_in_transaction(request.app.state.engine, match_conditions.rules)


@router.get("/me/calendar", response_model=list[CalendarItem])
def me_calendar(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, sch.calendar)


@router.get("/seasons/{season_id}/standings", response_model=list[StandingRow])
def season_standings(season_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    def go(c: Connection, me: UUID) -> Any:
        lg.get_season(c, me, season_id)
        return sr.standings(c, season_id)
    return _with_club(request, p, go)


@router.get("/seasons/{season_id}/bracket", response_model=list[BracketItem])
def season_bracket(season_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    def go(c: Connection, me: UUID) -> Any:
        lg.get_season(c, me, season_id)
        return sr.bracket(c, season_id)
    return _with_club(request, p, go)


@router.post("/leagues/{league_id}/new-season", response_model=SeasonOut, status_code=201)
def league_new_season(league_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                      idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/leagues/{league_id}/new-season", {},
                       lambda c, me: lg.new_season(c, me, league_id), ok=201)


@router.post("/dev/seasons/{season_id}/fast-forward", response_model=FastForwardOut)
def dev_fast_forward(season_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    """DEV/TEST ONLY: 404 everywhere except local/test environments."""
    if settings.environment not in ("local", "test"):
        raise ApiError(404, Reason.NOT_FOUND, "Not found.")
    eng = request.app.state.engine
    with eng.connect() as c:  # must be a member
        if c.execute(text("select 1 from season_members m join clubs cl on cl.id=m.club_id "
                          "where m.season_id=:s and cl.account_id=:a"), {"s": season_id, "a": p.account_id}).first() is None:
            raise ApiError(404, Reason.NOT_FOUND, "Season not found.")
    n = sr.fast_forward(eng, season_id)
    with eng.connect() as c:
        st = c.execute(text("select status from seasons where id=:s"), {"s": season_id}).scalar_one()
    return {"fixtures_played": n, "season_status": st}


@router.get("/inbox", response_model=InboxOut)
def get_inbox(request: Request, p: CurrentPrincipal,
              limit: Annotated[int, Query(ge=1, le=50)] = 30, before: int | None = None) -> Any:
    return _with_club(request, p, lambda c, me: inbox_view(c, me, limit, before))


@router.get("/inbox/preferences", response_model=NotificationPrefs)
def get_inbox_prefs(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lambda c, me: notif_prefs(c, me))


@router.put("/inbox/preferences", response_model=NotificationPrefs)
def put_inbox_prefs(body: NotificationPrefsPatch, request: Request, response: Response, p: CurrentPrincipal,
                    idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, "PUT /v1/inbox/preferences",
                       body.model_dump(exclude_none=True),
                       lambda c, me: notif_set_prefs(c, me, body.model_dump(exclude_none=True)))


@router.post("/inbox/read", response_model=InboxOut)
def post_inbox_read(body: MarkRead, request: Request, response: Response, p: CurrentPrincipal,
                    idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, "POST /v1/inbox/read", body.model_dump(),
                       lambda c, me: inbox_read(c, me, body.up_to_seq))


@router.get("/club/tactics", response_model=TacticsOut)
def get_club_tactics(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, get_tactics)


@router.put("/club/tactics", response_model=TacticsOut)
def put_club_tactics(body: PutTactics, request: Request, response: Response, p: CurrentPrincipal,
                     idempotency_key: IdemKey = None) -> Any:
    def apply(c: Any, me: Any) -> Any:
        lock_resources(c, [("club", str(me))])
        sent = body.model_fields_set
        extra: dict[str, Any] = {}
        if "keeper_id" in sent:
            extra["keeper_id"] = body.keeper_id
        if "bowl_phases" in sent:
            extra["bowl_phases"] = body.bowl_phases.model_dump() if body.bowl_phases else {}
        if "super_over" in sent:
            extra["super_over"] = body.super_over.model_dump() if body.super_over else {}
        return put_tactics(c, me, expected_version=body.expected_version, captain_id=body.captain_id,
                           vice_id=body.vice_id, bat_plan=body.bat_plan, bowl_plan=body.bowl_plan,
                           impact_plan=body.impact_plan, **extra)
    return _idem_write(request, response, p, idempotency_key, "PUT /v1/club/tactics",
                       body.model_dump(mode="json", exclude_unset=True), apply)


PB_OP = "/v1/club/playbooks"


@router.get("/club/playbooks", response_model=PlaybooksOut)
def get_club_playbooks(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, pbk.list_playbooks)


@router.post("/club/playbooks", response_model=PlaybookOut, status_code=201)
def post_club_playbook(body: CreatePlaybook, request: Request, response: Response, p: CurrentPrincipal,
                       idempotency_key: IdemKey = None) -> Any:
    def apply(c: Any, me: Any) -> Any:
        lock_resources(c, [("club", str(me))])
        return pbk.create(c, me, name=body.name, rules=[r.model_dump() for r in body.rules], scope=body.scope,
                          scope_id=body.scope_id, is_default=body.is_default)
    return _idem_write(request, response, p, idempotency_key, f"POST {PB_OP}", body.model_dump(mode="json"),
                       apply, ok=201)


@router.put("/club/playbooks/{playbook_id}", response_model=PlaybookOut)
def put_club_playbook(playbook_id: UUID, body: UpdatePlaybook, request: Request, response: Response,
                      p: CurrentPrincipal, idempotency_key: IdemKey = None) -> Any:
    def apply(c: Any, me: Any) -> Any:
        lock_resources(c, [("club", str(me))])
        return pbk.update(c, me, playbook_id, expected_version=body.expected_version, name=body.name,
                          rules=[r.model_dump() for r in body.rules], scope=body.scope, scope_id=body.scope_id)
    return _idem_write(request, response, p, idempotency_key, f"PUT {PB_OP}/{playbook_id}",
                       body.model_dump(mode="json"), apply)


@router.post("/club/playbooks/{playbook_id}/duplicate", response_model=PlaybookOut, status_code=201)
def post_duplicate_playbook(playbook_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                            idempotency_key: IdemKey = None) -> Any:
    def apply(c: Any, me: Any) -> Any:
        lock_resources(c, [("club", str(me))])
        return pbk.duplicate(c, me, playbook_id)
    return _idem_write(request, response, p, idempotency_key, f"POST {PB_OP}/{playbook_id}/duplicate", {},
                       apply, ok=201)


@router.post("/club/playbooks/{playbook_id}/default", response_model=PlaybooksOut)
def post_default_playbook(playbook_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                          idempotency_key: IdemKey = None) -> Any:
    def apply(c: Any, me: Any) -> Any:
        lock_resources(c, [("club", str(me))])
        return pbk.set_default(c, me, playbook_id)
    return _idem_write(request, response, p, idempotency_key, f"POST {PB_OP}/{playbook_id}/default", {}, apply)


@router.delete("/club/playbooks/{playbook_id}", response_model=PlaybooksOut)
def delete_club_playbook(playbook_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                         idempotency_key: IdemKey = None) -> Any:
    def apply(c: Any, me: Any) -> Any:
        lock_resources(c, [("club", str(me))])
        return pbk.delete(c, me, playbook_id)
    return _idem_write(request, response, p, idempotency_key, f"DELETE {PB_OP}/{playbook_id}", {}, apply)


@router.get("/fixtures/{fixture_id}/playbook", response_model=PlaybookHistory)
def fixture_playbook(fixture_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    """The caller's own playbook actions in one match. The opponent's are never returned."""
    return _with_club(request, p, lambda c, me: pbk.history(c, me, fixture_id))


@router.get("/me/privacy", response_model=PrivacyState)
def get_privacy(request: Request, p: CurrentPrincipal) -> Any:
    """The caller's consent record: accepted legal version, 18+ confirmation and the personalised ads choice."""
    return run_in_transaction(request.app.state.engine, lambda c: consent.state(c, p.account_id))


# The three consent writes carry no value and affect nobody else, and repeating one changes nothing, so like the
# age confirmation they need no Idempotency-Key. Guests may use them too.
@router.post("/me/privacy/accept", response_model=PrivacyState)
def post_privacy_accept(body: LegalAcceptIn, request: Request, p: CurrentPrincipal) -> Any:
    hit(request.app.state.engine, f"write:{p.account_id}", WRITE_LIMIT, 60)
    return run_in_transaction(request.app.state.engine, lambda c: consent.accept_legal(c, p.account_id, body.version))


@router.post("/me/privacy/adult", response_model=PrivacyState)
def post_privacy_adult(body: AdultConfirmIn, request: Request, p: CurrentPrincipal) -> Any:
    hit(request.app.state.engine, f"write:{p.account_id}", WRITE_LIMIT, 60)
    return run_in_transaction(request.app.state.engine, lambda c: consent.confirm_adult(c, p.account_id))


@router.post("/me/privacy/ads", response_model=PrivacyState)
def post_privacy_ads(body: AdsConsentIn, request: Request, p: CurrentPrincipal) -> Any:
    hit(request.app.state.engine, f"write:{p.account_id}", WRITE_LIMIT, 60)
    return run_in_transaction(request.app.state.engine,
                              lambda c: consent.set_personalized_ads(c, p.account_id, body.personalized))


@router.get("/me/export")
def get_my_export(request: Request, p: CurrentPrincipal) -> Any:
    """Everything we hold about the caller. Heavily limited: it reads the whole account history."""
    hit(request.app.state.engine, f"export:{p.account_id}", 3, 3600)
    return run_in_transaction(request.app.state.engine, lambda c: export_data(c, p.account_id))


@router.post("/me/delete", response_model=DeleteOut)
def post_delete_account(body: DeleteAccount, request: Request, response: Response, p: CurrentPrincipal,
                        idempotency_key: IdemKey = None) -> Any:
    if not idempotency_key:
        raise ApiError(422, Reason.INVALID, "Idempotency-Key header is required.")
    if not body.confirm:
        raise ApiError(422, Reason.INVALID, "Confirm the deletion.")
    hit(request.app.state.engine, f"write:{p.account_id}", WRITE_LIMIT, 60)

    def work(c: Any) -> tuple[int, dict[str, Any], bool]:
        club = c.execute(text("select id from clubs where account_id=:a"), {"a": p.account_id}).scalar()
        return run_idempotent(c, principal=p.account_id, operation="POST /v1/me/delete", key=idempotency_key,
                              request=body.model_dump(),
                              handler=lambda: (200, jsonable_encoder(request_deletion(c, p.account_id, club))))

    status, payload, replayed = run_in_transaction(request.app.state.engine, work)
    raise_if_rejection(status, payload)
    response.status_code = status
    response.headers["Idempotent-Replayed"] = str(replayed).lower()
    return payload


@router.get("/me/deletion", response_model=DeletionState)
def get_deletion_state(request: Request, p: DeletingPrincipal) -> Any:
    return run_in_transaction(request.app.state.engine, lambda c: deletion_state(c, p.account_id))


@router.post("/me/delete/cancel", response_model=DeletionState)
def post_cancel_deletion(request: Request, response: Response, p: DeletingPrincipal,
                         idempotency_key: IdemKey = None) -> Any:
    if not idempotency_key:
        raise ApiError(422, Reason.INVALID, "Idempotency-Key header is required.")
    hit(request.app.state.engine, f"write:{p.account_id}", WRITE_LIMIT, 60)

    def work(c: Any) -> tuple[int, dict[str, Any], bool]:
        return run_idempotent(c, principal=p.account_id, operation="POST /v1/me/delete/cancel",
                              key=idempotency_key, request={},
                              handler=lambda: (200, jsonable_encoder(cancel_deletion(c, p.account_id))))

    status, payload, replayed = run_in_transaction(request.app.state.engine, work)
    raise_if_rejection(status, payload)
    response.status_code = status
    response.headers["Idempotent-Replayed"] = str(replayed).lower()
    return payload


@router.get("/fixtures/{fixture_id}/live", response_model=LiveView)
def fixture_live(fixture_id: UUID, request: Request, p: CurrentPrincipal,
                 since: int = Query(0, ge=0)) -> Any:
    return _with_club(request, p, lambda c, me: lm.view(c, me, fixture_id, since))


@router.get("/fixtures/{fixture_id}/watch", response_model=WatchView)
def fixture_watch(fixture_id: UUID, request: Request, p: CurrentPrincipal,
                  since: int = Query(0, ge=0)) -> Any:
    """Spectator mode: anyone who can see the fixture's season may watch, without any tactical control."""
    def go(c: Connection, me: UUID) -> Any:
        season = c.execute(text("select season_id from fixtures where id=:f"), {"f": fixture_id}).scalar()
        if season is None or not lm.enabled(c):
            raise ApiError(404, Reason.NOT_FOUND, "Match not found.")
        lg.get_season(c, me, season)  # visibility check (404 for private non-members)
        return lm.watch(c, fixture_id, since)
    return _with_club(request, p, go)


@router.get("/fixtures/{fixture_id}/scorecard", response_model=Scorecard)
def fixture_scorecard(fixture_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lambda c, me: lm.scorecard(c, me, fixture_id))


@router.get("/fixtures/{fixture_id}/analysis", response_model=MatchAnalysis)
def fixture_analysis(fixture_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    """Post-match analysis for the two clubs in a finished match. Facts only; the viewer's own tactics only."""
    return _with_club(request, p, lambda c, me: match_analysis.analysis(c, me, fixture_id))


@router.get("/me/matches", response_model=list[MatchHistoryItem])
def me_matches(request: Request, p: CurrentPrincipal, limit: Annotated[int, Query(ge=1, le=50)] = 20,
               before: Annotated[datetime | None, Query()] = None) -> Any:
    """The club's completed matches, newest first. Page with `before` = the last item's scheduled_at."""
    return _with_club(request, p, lambda c, me: match_analysis.history(c, me, before, limit))


@router.post("/fixtures/{fixture_id}/toss", response_model=TossOut)
def fixture_toss(fixture_id: UUID, body: TossChoice, request: Request, response: Response,
                 p: CurrentPrincipal, idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/fixtures/{fixture_id}/toss",
                       body.model_dump(mode="json"),
                       lambda c, club_id: lm.submit_toss(c, fixture_id, club_id, body.choice))


@router.post("/fixtures/{fixture_id}/commands", response_model=MatchCommandOut)
def fixture_command(fixture_id: UUID, body: MatchCommand, request: Request, response: Response,
                    p: CurrentPrincipal, idempotency_key: IdemKey = None) -> Any:
    def fn(c: Any, club_id: Any) -> dict[str, Any]:
        cmd = body.model_dump(exclude={"over_no"}, exclude_none=True)
        return lm.submit_command(c, fixture_id, club_id, body.over_no, cmd)
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/fixtures/{fixture_id}/commands",
                       body.model_dump(mode="json"), fn)


@router.get("/grants/status", response_model=GrantStatus)
def grants_status(request: Request, p: CurrentPrincipal) -> Any:
    return run_in_transaction(request.app.state.engine,
                              lambda c: grants.status(c, _my_club_id(c, p.account_id).id))


@router.post("/grants/claim", response_model=GrantClaimOut)
def grants_claim(request: Request, response: Response, p: CurrentPrincipal,
                 idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, "POST /v1/grants/claim", {},
                       lambda c, club: grants.claim(c, club))


@router.get("/shop", response_model=ShopOut)
def shop_items(request: Request, p: CurrentPrincipal) -> Any:
    return run_in_transaction(request.app.state.engine,
                              lambda c: shop.catalogue(c, _my_club_id(c, p.account_id).id))


@router.post("/shop/{sku}/buy", response_model=ShopBuyOut)
def shop_buy(sku: str, request: Request, response: Response, p: CurrentPrincipal,
             idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/shop/{sku}/buy", {},
                       lambda c, club: shop.buy(c, club, sku))


@router.post("/shop/{sku}/equip", response_model=ShopEquipOut)
def shop_equip(sku: str, request: Request, response: Response, p: CurrentPrincipal,
               idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/shop/{sku}/equip", {},
                       lambda c, club: shop.equip(c, club, sku))


@router.get("/daily/status", response_model=DailyStatus)
def daily_status(request: Request, p: CurrentPrincipal) -> Any:
    return run_in_transaction(request.app.state.engine,
                              lambda c: daily.status(c, _my_club_id(c, p.account_id).id))


@router.post("/daily/claim", response_model=DailyClaimOut)
def daily_claim(request: Request, response: Response, p: CurrentPrincipal,
                idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, "POST /v1/daily/claim", {},
                       lambda c, club: daily.claim(c, club))


@router.get("/friends", response_model=FriendsOut)
def friends_list(request: Request, p: CurrentPrincipal) -> Any:
    return run_in_transaction(request.app.state.engine,
                              lambda c: friends.list_all(c, _my_club_id(c, p.account_id).id))


@router.post("/friends/requests", response_model=FriendActionOut)
def friends_request(body: FriendRequestIn, request: Request, response: Response, p: CurrentPrincipal,
                    idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, "POST /v1/friends/requests",
                       body.model_dump(mode="json"), lambda c, club: friends.request(c, club, body.club_name))


@router.post("/friends/{club_id}/accept", response_model=FriendActionOut)
def friends_accept(club_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                   idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/friends/{club_id}/accept", {},
                       lambda c, club: friends.accept(c, club, club_id))


@router.post("/friends/{club_id}/decline", response_model=FriendActionOut)
@router.post("/friends/{club_id}/remove", response_model=FriendActionOut)
def friends_remove(club_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                   idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/friends/{club_id}/remove", {},
                       lambda c, club: friends.remove(c, club, club_id))


@router.post("/seasons/{season_id}/invites/send", response_model=LeagueInviteAction)
def league_invite_send(season_id: UUID, body: LeagueInviteIn, request: Request, response: Response,
                       p: CurrentPrincipal, idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/seasons/{season_id}/invites/send",
                       body.model_dump(mode="json"),
                       lambda c, club: league_invites.send(c, club, season_id, body.club_id))


@router.get("/league-invites", response_model=LeagueInvitesOut)
def league_invites_mine(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, league_invites.mine)


@router.post("/league-invites/{invite_id}/accept", response_model=SeasonOut)
def league_invite_accept(invite_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                         idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/league-invites/{invite_id}/accept", {},
                       lambda c, club: league_invites.accept(c, club, invite_id))


@router.post("/league-invites/{invite_id}/decline", response_model=LeagueInviteAction)
def league_invite_decline(invite_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
                          idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/league-invites/{invite_id}/decline", {},
                       lambda c, club: league_invites.decline(c, club, invite_id))


@router.get("/friends/{club_id}/compare", response_model=CompareOut)
def friends_compare(club_id: UUID, request: Request, p: CurrentPrincipal) -> Any:
    return run_in_transaction(request.app.state.engine,
                              lambda c: friends.compare(c, _my_club_id(c, p.account_id).id, club_id))


@router.get("/ads/status")
def ads_status(request: Request, p: CurrentPrincipal) -> Any:
    def work(c: Any) -> Any:
        return ads.status(c, _my_club_id(c, p.account_id).id)
    return run_in_transaction(request.app.state.engine, work)


@router.post("/ads/offers", status_code=201)
def ads_offer(body: AdOfferIn, request: Request, response: Response, p: CurrentPrincipal,
              idempotency_key: IdemKey = None) -> Any:
    net = ad_integrity.hash_network(ad_integrity.network_key(
        request.headers.get("x-forwarded-for"), request.client.host if request.client else None,
        settings.ads_trusted_proxy_hops))
    risks: list[dict[str, Any]] = []

    def handler(c: Any, club: UUID) -> Any:
        risks.clear()  # a retried transaction starts its list again
        return ads.create_offer(c, club, body.currency, body.placement, net_hash=net, risks=risks)
    try:
        return _idem_write(request, response, p, idempotency_key, "POST /v1/ads/offers", body.model_dump(),
                           handler, ok=201)
    finally:
        ad_integrity.record(request.app.state.engine, risks)


@router.post("/ads/callback")
def ads_callback(body: AdCallback, request: Request) -> Any:
    """Server-to-server from the ad network. Authenticated by signature, not by a user token. The signature
    is verified first (no database work), so unsigned spam is refused without touching the shared limit."""
    ads.verify_callback(secret=settings.ads_callback_secret, offer_id=body.offer_id,
                        provider_txn=body.provider_txn, signature=body.signature)
    hit(request.app.state.engine, "ads_callback", 600, 60)
    risks: list[dict[str, Any]] = []

    def work(c: Any) -> Any:
        risks.clear()
        return ads.grant_from_callback(c, secret=settings.ads_callback_secret, offer_id=body.offer_id,
                                       provider_txn=body.provider_txn, signature=body.signature, risks=risks)
    try:
        return run_in_transaction(request.app.state.engine, work)
    finally:
        ad_integrity.record(request.app.state.engine, risks)


@router.get("/scout", response_model=ScoutOut)
def scout_status(request: Request, p: CurrentPrincipal) -> Any:
    return run_in_transaction(request.app.state.engine,
                              lambda c: scouting.status(c, _my_club_id(c, p.account_id).id))


@router.post("/scout/trips", response_model=ScoutTripOut, status_code=201)
def scout_trip(body: ScoutTripIn, request: Request, response: Response, p: CurrentPrincipal,
               idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, "POST /v1/scout/trips", body.model_dump(),
                       lambda c, club: scouting.send(c, club, body.kind, body.criteria.model_dump()), ok=201)


@router.post("/scout/prospects/{prospect_id}/sign", response_model=ScoutSignOut)
def scout_sign(prospect_id: UUID, request: Request, response: Response, p: CurrentPrincipal,
               idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, f"POST /v1/scout/prospects/{prospect_id}/sign", {},
                       lambda c, club: scouting.sign(c, club, prospect_id))


@router.get("/club/identity", response_model=IdentityOut)
def identity_get(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, identity.get)


@router.put("/club/identity", response_model=IdentityOut)
def identity_put(body: IdentityIn, request: Request, response: Response, p: CurrentPrincipal,
                 idempotency_key: IdemKey = None) -> Any:
    return _idem_write(request, response, p, idempotency_key, "PUT /v1/club/identity", body.model_dump(),
                       lambda c, club: identity.update(c, club, body.model_dump()))


@router.get("/countries", response_model=list[CountryItem])
def country_list(p: CurrentPrincipal) -> Any:
    """Every country a club can pick (ISO 3166-1 alpha-2, English names), sorted by name."""
    return [{"code": c, "name": n} for c, n in countries.COUNTRIES]


@router.put("/club/country", response_model=CountryOut)
def country_put(body: CountryIn, request: Request, response: Response, p: CurrentPrincipal,
                idempotency_key: IdemKey = None) -> Any:
    """Pick the club's home country, once (overseas rule). Players without a nationality get one now."""
    return _idem_write(request, response, p, idempotency_key, "PUT /v1/club/country", body.model_dump(),
                       lambda c, club: overseas.set_country(c, club, body.country))


@router.get("/club/tutorial", response_model=TutorialOut)
def tutorial_get(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, lambda c, club: progress.tutorial(c, club, p.account_id, p.is_guest))


@router.get("/club/profile", response_model=ProfileOut)
def profile_get(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, progress.profile)


@router.get("/home/desk", response_model=DeskOut)
def desk_get(request: Request, p: CurrentPrincipal) -> Any:
    return _with_club(request, p, home_desk)
