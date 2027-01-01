"""Public DTOs. Extra fields are rejected; projections never include private ledger data."""
from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class CreateClub(Strict):
    name: str = Field(min_length=2, max_length=32)
    city: str = Field(min_length=2, max_length=32)


class NameCheck(Strict):
    available: bool
    reason: Literal["ok", "taken", "invalid"]
    message: str
    suggestions: list[str]


class ClubOut(Strict):
    id: UUID
    name: str
    city: str
    version: int


class Wallet(Strict):
    purse_available: int  # lakh
    purse_reserved: int
    coins_available: int
    coins_reserved: int
    server_time: datetime


class Me(Strict):
    account_id: UUID
    status: str
    club: ClubOut | None


class PlayerOut(Strict):
    id: UUID
    name: str
    role: str
    age: int
    rating: int
    potential: int
    batting: int
    bowling: int
    fielding: int
    pace_handling: int
    spin_handling: int
    power: int
    accuracy: int
    composure: int
    tradable: bool  # false while starter-locked or non-tradable; no retire_age, seed or lock date


class Roster(Strict):
    roster_version: int
    players: list[PlayerOut]


class LineupOut(Strict):
    roster_version: int
    xi: list[UUID]
    bench: list[UUID]


class PutLineup(Strict):
    expected_roster_version: int
    xi: list[UUID]
    bench: list[UUID]


class TrainIn(Strict):
    skill: str


class TrainOut(Strict):
    player_id: UUID
    skill: str
    skill_before: int
    skill_after: int
    upgraded: bool
    xp: int
    xp_before: int
    xp_gained: int
    xp_next_threshold: int
    rating: int
    next_eligible_epoch: int


class SkillState(Strict):
    skill: str
    value: int
    xp: int
    xp_threshold: int
    at_potential: bool


class TrainingState(Strict):
    trained_this_week: bool
    next_eligible_epoch: int
    growth_this_cycle: int
    growth_cap: int
    xp_per_session: int
    skills: list[SkillState]


class ListedPlayer(Strict):
    id: UUID
    name: str
    role: str
    age: int
    rating: int
    potential: int
    batting: int
    bowling: int
    fielding: int
    pace_handling: int
    spin_handling: int
    power: int
    accuracy: int
    composure: int


class AuctionOut(Strict):
    id: UUID
    status: str
    kind: str
    reserve_lakh: int
    current_price_lakh: int
    min_next_bid_lakh: int
    end_at: datetime
    server_time: datetime
    bid_count: int
    revision: int
    i_am_seller: bool
    i_am_leading: bool
    my_max_lakh: int | None
    buy_now_lakh: int | None
    seller_name: str | None
    player: ListedPlayer
    is_system: bool = False
    watched: bool = False
    my_state: str | None = None
    listed_at: datetime | None = None


class TypicalPrice(Strict):
    typical_lakh: int | None
    sample_size: int


class AuctionPage(Strict):
    items: list[AuctionOut]
    next_cursor: str | None


class NewListing(Strict):
    player_id: UUID
    reserve_lakh: int
    duration_hours: int
    buy_now_lakh: int | None = None


class PlaceBid(Strict):
    max_lakh: int


class BidOut(Strict):
    auction_id: UUID
    status: str
    current_price_lakh: int
    end_at: datetime
    leading: bool
    my_max_lakh: int
    my_escrow_lakh: int
    min_next_bid_lakh: int
    extended: bool
    revision: int


class NewTradeOffer(Strict):
    to_club_id: UUID
    give_player_ids: list[UUID] = []
    get_player_ids: list[UUID]
    topup_lakh: int = 0


class CounterTrade(Strict):
    give_player_ids: list[UUID] = []
    get_player_ids: list[UUID]
    topup_lakh: int = 0


class TradeOut(Strict):
    id: UUID
    status: str
    direction: str
    other_club_id: UUID
    other_club_name: str
    topup_lakh: int
    fee_lakh: int
    counter_of: UUID | None
    expires_at: datetime
    created_at: datetime
    give: list[ListedPlayer]
    get: list[ListedPlayer]


class ReleasePlayer(Strict):
    confirm: bool


class ReleaseOut(Strict):
    player_id: UUID
    roster_version: int


class ClubHit(Strict):
    id: UUID
    name: str
    city: str


class NewLeague(Strict):
    name: str
    visibility: str
    capacity: int
    frequency: int = 3
    timezone: str
    start_minute: int


class EditSeason(Strict):
    name: str | None = None
    capacity: int | None = None
    frequency: int | None = None
    timezone: str | None = None
    start_minute: int | None = None


class JoinInvite(Strict):
    token: str


class SeasonOut(Strict):
    id: UUID
    league_id: UUID
    league_name: str
    number: int
    status: str
    visibility: str
    capacity: int
    frequency: int
    timezone: str
    start_minute: int
    member_count: int
    seats_left: int
    commissioner_name: str
    i_am_member: bool
    i_am_commissioner: bool
    recruiting_deadline: datetime
    starts_at: datetime | None
    cancel_reason: str | None
    invite_expires_at: datetime | None
    invite_token: str | None
    hosted: bool
    joined_names: list[str]


class PlayNow(Strict):
    timezone: str = "Asia/Kolkata"


class SeasonMember(Strict):
    club_id: UUID
    name: str
    city: str
    is_commissioner: bool
    is_host: bool


class LeaveOut(Strict):
    season_id: UUID
    status: str


class FixtureOut(Strict):
    id: UUID
    season_id: UUID
    stage: str
    round: int
    home_club_id: UUID
    away_club_id: UUID
    home_name: str
    away_name: str
    scheduled_at: datetime
    status: str
    home_score: str | None = None
    away_score: str | None = None
    winner_club_id: UUID | None = None
    result_text: str | None = None


class CalendarItem(FixtureOut):
    league_name: str


class StandingRow(Strict):
    rank: int
    club_id: UUID
    name: str
    played: int
    wins: int
    losses: int
    ties: int
    no_contests: int
    points: int
    nrr: float
    rf: int
    bf: int
    ra: int
    ba: int


class BracketItem(Strict):
    id: UUID
    stage: str
    round: int
    status: str
    scheduled_at: datetime
    home_club_id: UUID
    away_club_id: UUID
    home_name: str
    away_name: str
    winner_club_id: UUID | None
    outcome: str | None


class NewSeason(Strict):
    pass


class FastForwardOut(Strict):
    fixtures_played: int
    season_status: str


class InboxItem(Strict):
    seq: int
    kind: str
    title: str
    body: str
    resource_id: str | None = None
    data: dict[str, Any]
    created_at: datetime


class InboxOut(Strict):
    unread: int
    last_read_seq: int
    items: list[InboxItem]


class MarkRead(Strict):
    up_to_seq: int


class TacticsOut(Strict):
    captain_id: UUID | None = None
    vice_id: UUID | None = None
    bat_plan: str
    bowl_plan: str
    impact_plan: str
    version: int
    captain_effect: bool  # false until a new engine version gives the captain a gameplay effect


class PutTactics(Strict):
    expected_version: int
    captain_id: UUID | None = None
    vice_id: UUID | None = None
    bat_plan: str = "adaptive"
    bowl_plan: str = "adaptive"
    impact_plan: str = "manual"


class DeleteAccount(Strict):
    confirm: bool


class DeleteOut(Strict):
    status: str
    purge_at: datetime


class DeletionState(Strict):
    status: str
    purge_at: datetime | None = None


class ImpactSwap(Strict):
    incoming: str = Field(min_length=1, max_length=64)
    outgoing: str = Field(min_length=1, max_length=64)


class MatchCommand(Strict):
    over_no: int = Field(ge=0, le=59)
    intent: str | None = Field(default=None, max_length=16)
    bowler: str | None = Field(default=None, max_length=64)
    next_batter: str | None = Field(default=None, max_length=64)
    impact: ImpactSwap | None = None


class MatchCommandOut(Strict):
    over_no: int
    revision: int


class LivePlayer(Strict):
    id: str
    name: str
    overs_left: int | None = None


class LiveScore(Strict):
    runs: int
    wickets: int
    balls: int
    target: int | None


class LiveImpact(Strict):
    bench: list[LivePlayer]
    xi: list[LivePlayer]


class LiveOver(Strict):
    over_no: int
    innings: int
    outcomes: list[Any]
    score: str


class TossChoice(Strict):
    choice: Literal["bat", "field"]


class TossOut(Strict):
    choice: str


class LiveToss(Strict):
    winner_club_id: UUID
    can_choose: bool
    pitch: str
    choice: str | None


class ScoreBatter(Strict):
    id: str
    name: str
    runs: int
    balls: int
    fours: int
    sixes: int
    out: bool
    dismissal: str | None = None


class ScoreBowler(Strict):
    id: str
    name: str
    balls: int
    runs: int
    wickets: int


class ScoreInnings(Strict):
    batting_club_id: UUID
    runs: int
    wickets: int
    balls: int
    extras: int
    batters: list[ScoreBatter]
    bowlers: list[ScoreBowler]


class Scorecard(Strict):
    fixture_id: UUID
    winner_club_id: UUID | None
    reason: str | None
    innings: list[ScoreInnings]


class LiveView(Strict):
    fixture_id: UUID
    status: str
    over_no: int
    window_ends_at: datetime
    server_time: datetime
    innings: int
    my_side: str
    score: LiveScore
    bowlers: list[LivePlayer]
    batters: list[LivePlayer]
    impact: LiveImpact | None
    my_command: dict[str, Any] | None
    last_over: LiveOver | None
    toss: LiveToss
    winner_club_id: UUID | None = None
    reason: str | None = None
    super_overs: int = 0


class GrantStatus(Strict):
    policy_version: str
    amount_lakh: int
    available: bool
    next_cycle_in_seconds: int


class GrantClaimOut(Strict):
    amount_lakh: int
    cycle: int
    next_cycle_in_seconds: int


class ShopItem(Strict):
    sku: str
    kind: str
    name: str
    price_coins: int
    owned: bool
    equipped: bool


class ShopOut(Strict):
    items: list[ShopItem]


class ShopBuyOut(Strict):
    sku: str
    price_coins: int


class ShopEquipOut(Strict):
    sku: str
    kind: str


class DailyStatus(Strict):
    policy_version: str
    available: bool
    streak: int
    amount_coins: int
    next_in_seconds: int


class DailyClaimOut(Strict):
    amount_coins: int
    streak: int
    next_in_seconds: int


class FriendClub(Strict):
    club_id: UUID
    name: str
    city: str


class FriendsOut(Strict):
    friends: list[FriendClub]
    incoming: list[FriendClub]
    outgoing: list[FriendClub]


class FriendRequestIn(Strict):
    club_name: str = Field(min_length=2, max_length=32)


class FriendActionOut(Strict):
    club_id: UUID
    status: str


class CompareSide(Strict):
    club_id: UUID
    name: str
    city: str
    squad_size: int
    top11_total: int
    top11_average: int
    age_days: int


class CompareOut(Strict):
    me: CompareSide
    them: CompareSide


class AdOfferIn(Strict):
    currency: str  # 'purse' | 'coins'
    placement: str


class AdCallback(Strict):
    offer_id: UUID
    provider_txn: str = Field(min_length=4, max_length=200)
    signature: str = Field(min_length=16, max_length=200)
