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
    # ISO 3166-1 alpha-2 home country (overseas rule). Optional: a club can pick it later, once.
    country: str | None = Field(default=None, pattern=r"^[A-Z]{2}$")
    # The manager's public name in the game (same name filter as the club name). Optional.
    manager_name: str | None = Field(default=None, min_length=2, max_length=32)


class CountryIn(Strict):
    country: str = Field(pattern=r"^[A-Z]{2}$")


class CountryOut(Strict):
    country: str
    version: int


class CountryItem(Strict):
    code: str
    name: str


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
    country: str | None = None  # null until the manager picks one (no overseas rule until then)
    rename_allowed: bool = False  # a moderator renamed the club; the owner may choose a new name once
    manager_name: str | None = None  # the manager's public name; null when never set


class Wallet(Strict):
    purse_available: int  # lakh
    purse_reserved: int
    coins_available: int
    coins_reserved: int
    server_time: datetime


class GuestNotice(Strict):
    """Guest inactivity release (guest-release-v1): the release date, or that the club was released."""
    state: Literal["warning", "released"]
    message: str
    club_name: str
    release_at: datetime | None
    released_at: datetime | None


class Me(Strict):
    account_id: UUID
    status: str
    club: ClubOut | None
    guest_notice: GuestNotice | None = None
    age_confirmed: bool
    country: str | None = None  # ISO 3166-1 alpha-2; null until the player picks one
    currency: str | None = None  # ISO 4217, display only; the purse is the same number for everyone
    legal_accepted: bool = False  # the current Terms of Play and Privacy Notice version (consent-v1)


class AgeConfirmationIn(Strict):
    """The sign-up checkbox "I am 13 or older". Only this exact shape is accepted; no birth date or age."""
    model_config = ConfigDict(extra="forbid", strict=True)
    minimum_age: Literal[13]
    confirmed: Literal[True]
    # The same tick accepts the Terms of Play and Privacy Notice shown beside it; older clients send neither.
    legal_version: str | None = Field(default=None, min_length=1, max_length=64)


class RegionIn(Strict):
    """Country and display currency (region-v1). Display only: no amount changes, no exchange rates."""
    model_config = ConfigDict(extra="forbid", strict=True)
    country: str = Field(pattern=r"^[A-Z]{2}$")
    currency: str = Field(pattern=r"^[A-Z]{3}$")


class RegionOut(Strict):
    country: str
    currency: str


class AgeConfirmationOut(Strict):
    age_confirmed_at: datetime
    age_policy: str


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
    nationality: str | None = None  # ISO alpha-2; null until the owning club picks its country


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
    next_session_upgrade: bool  # the next session raises this skill by at least a point


class SkillChange(Strict):
    source: Literal["training", "ageing"]
    skill: str
    before: int
    after: int
    xp_gained: int | None  # training only
    at: int  # epoch seconds


class TrainingState(Strict):
    trained_this_week: bool
    next_eligible_epoch: int
    growth_this_cycle: int
    growth_cap: int
    xp_per_session: int
    skills: list[SkillState]
    history: list[SkillChange]  # skill changes while at the caller's club, newest first


SpecialisationCode = Literal[
    "opener", "powerplay_aggressor", "anchor", "middle_order", "spin_specialist", "pace_specialist", "finisher",
    "keeper_batter", "new_ball", "swing", "strike", "fast", "controller", "attacking_spinner", "economical", "death",
    "batting_all_rounder", "bowling_all_rounder", "pace_bowling_all_rounder", "spin_bowling_all_rounder"]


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
    bat_hand: Literal["left", "right"]
    nationality: str | None = None  # ISO alpha-2 (overseas rule); null only for a player never assigned one
    # None for specialist batters and keepers, who do not bowl regularly. Display only: no engine reads it.
    bowl_style: Literal["right_arm_fast", "left_arm_fast", "right_arm_medium", "off_spin", "leg_spin",
                        "left_arm_orthodox", "left_arm_wrist"] | None
    # spec section 7, derived from the attributes above; strongest first. Match effect only on engine v7.
    specialisations: list[SpecialisationCode]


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
    low_lakh: int | None
    high_lakh: int | None
    confidence: Literal["none", "low", "normal"]
    sample_size: int
    window_days: int


class WalletTx(Strict):
    id: UUID
    at: datetime
    currency: Literal["purse", "coins"]
    source: str
    label: str
    available_delta: int
    reserved_delta: int
    ref: str | None


class WalletTxPage(Strict):
    items: list[WalletTx]
    next_cursor: str | None


class PlayerHistoryEvent(Strict):
    kind: str
    label: str
    at: datetime
    club_name: str | None
    price_lakh: int | None


class PlayerHistoryOut(Strict):
    player_id: UUID
    name: str
    events: list[PlayerHistoryEvent]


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
    impact_player: bool = True  # false: the league plays without the Impact Player (engine v8 only)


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
    impact_player: bool = True


class PlayNow(Strict):
    timezone: str = "UTC"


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
    pitch: Literal["balanced", "pace", "spin"] | None = None  # published before kick-off; None = not yet
    home_score: str | None = None
    away_score: str | None = None
    winner_club_id: UUID | None = None
    result_text: str | None = None


class ClubBadge(Strict):
    name: str
    crest: str
    kit_primary: str
    kit_secondary: str
    kit_pattern: str


class CalendarItem(FixtureOut):
    league_name: str
    home_badge: ClubBadge
    away_badge: ClubBadge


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
    group: Literal["needs_you", "news"] = "news"
    category: str | None = None
    resource_id: str | None = None
    data: dict[str, Any]
    created_at: datetime


class NotificationPrefs(Strict):
    match_reminder: bool
    match_result: bool
    support_reply: bool
    social: bool
    lineup: bool


class NotificationPrefsPatch(Strict):
    match_reminder: bool | None = None
    match_result: bool | None = None
    support_reply: bool | None = None
    social: bool | None = None
    lineup: bool | None = None


class InboxOut(Strict):
    unread: int
    last_read_seq: int
    items: list[InboxItem]


class MarkRead(Strict):
    up_to_seq: int


class BowlPhases(Strict):
    """Preferred bowlers per phase, first choice first: powerplay overs 1-6, middle 7-15, death 16-20."""
    powerplay: list[UUID] = Field(default_factory=list, max_length=3)
    middle: list[UUID] = Field(default_factory=list, max_length=3)
    death: list[UUID] = Field(default_factory=list, max_length=3)


class SuperOverPicks(Strict):
    """Saved Super Over choice (engine v8): up to three batters in order and a bowler. Picks that are not legal on
    the day (not in the XI, already out in an earlier Super Over, bowled the last one) are filled automatically."""
    batters: list[UUID] = Field(default_factory=list, max_length=3)
    bowler: UUID | None = None


class TacticsOut(Strict):
    captain_id: UUID | None = None
    vice_id: UUID | None = None
    keeper_id: UUID | None = None  # designated wicketkeeper; display only
    bat_plan: str
    bowl_plan: str
    impact_plan: str
    bowl_phases: BowlPhases = Field(default_factory=BowlPhases)
    bowling_plan_active: bool = False  # false while the bowling_plans flag is off: saved but not yet used
    auto_impact_active: bool = False  # false while the auto_impact flag is off: an 'auto' choice is saved, not used
    version: int
    captain_effect: bool  # true while engine v8 is on: the captain (or vice) steadies the XI under pressure
    super_over: SuperOverPicks = Field(default_factory=SuperOverPicks)
    super_over_active: bool = False  # true while engine v8 is on: saved Super Over picks are used


class PutTactics(Strict):
    """keeper_id and bowl_phases are optional: leave them out to keep what is saved (send null to clear the
    keeper)."""
    expected_version: int
    captain_id: UUID | None = None
    vice_id: UUID | None = None
    keeper_id: UUID | None = None
    bat_plan: str = "adaptive"
    bowl_plan: str = "adaptive"
    impact_plan: str = "manual"
    bowl_phases: BowlPhases | None = None
    super_over: SuperOverPicks | None = None


class PrivacyState(Strict):
    legal_version: str
    accepted_version: str | None
    accepted_at: datetime | None
    legal_accepted: bool
    adult_confirmed: bool
    adult_confirmed_at: datetime | None
    personalized_ads: bool


class LegalAcceptIn(Strict):
    model_config = ConfigDict(extra="forbid", strict=True)
    version: str = Field(min_length=1, max_length=64)


class AdultConfirmIn(Strict):
    """The "I am 18 or older" confirmation. Only this exact shape; no birth date or age."""
    model_config = ConfigDict(extra="forbid", strict=True)
    minimum_age: Literal[18]
    confirmed: Literal[True]


class AdsConsentIn(Strict):
    model_config = ConfigDict(extra="forbid", strict=True)
    personalized: bool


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
    part_time: bool = False  # engine v8: a batter who may bowl (not one of the XI's five frontline bowlers)
    specialisations: list[SpecialisationCode] = []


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


class PitchRule(Strict):
    key: Literal["balanced", "pace", "spin"]
    name: str
    summary: str
    effects: list[str]


class ConditionsRules(Strict):
    pitches: list[PitchRule]
    toss: list[str]
    surface_note: str
    assignment_note: str
    assigned_before_kickoff: bool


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


class ScoreSuperOver(Strict):
    """One side's over in a Super Over round (engine v8 records every ball; older engines only the totals)."""
    round: int
    batting_club_id: UUID
    runs: int
    wickets: int
    balls: int
    bowler: str | None
    batters: list[str]
    outcomes: list[Any]


class Scorecard(Strict):
    fixture_id: UUID
    winner_club_id: UUID | None
    reason: str | None
    innings: list[ScoreInnings]
    super_overs: list[ScoreSuperOver] = []


class LivePlaybookAction(Strict):
    innings: int
    over: int
    when: str
    do: str


class LivePlaybook(Strict):
    """The viewer's own playbook in this match and its latest actions. Never the opponent's."""
    name: str
    actions: list[LivePlaybookAction]


class FeedInnings(Strict):
    batting_club_id: UUID
    runs: int
    wickets: int
    balls: int


class FeedScoreboard(Strict):
    innings: list[FeedInnings]
    target: int | None
    run_rate: float | None
    runs_needed: int | None
    balls_left: int | None
    required_rate: float | None


class FeedBatter(Strict):
    id: str
    name: str
    on_strike: bool
    runs: int
    balls: int
    fours: int
    sixes: int


class FeedPartnership(Strict):
    runs: int
    balls: int


class FeedBowler(Strict):
    id: str
    name: str
    overs: str
    runs: int
    wickets: int
    economy: float | None


class FeedOver(Strict):
    innings: int
    over: int
    bowler: str
    outcomes: list[str]
    score: str


class FeedBall(Strict):
    seq: int
    innings: int
    over: str
    kind: str
    outcome: str
    text: str
    score: str


class FeedEvent(Strict):
    seq: int
    innings: int
    over: str
    kind: str
    club_id: UUID
    text: str


class MatchFeed(Strict):
    """Public match feed: derived only from overs already played. Never an approach, plan, command or seed."""
    scoreboard: FeedScoreboard
    crease: list[FeedBatter]
    partnership: FeedPartnership | None
    bowler: FeedBowler | None
    recent_overs: list[FeedOver]
    commentary: list[FeedBall]
    timeline: list[FeedEvent]
    last_seq: int


class LiveAlert(Strict):
    kind: str
    level: str
    text: str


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
    impact_player: bool = True  # False when the competition plays without the Impact Player rule (engine v8)
    my_playbook: LivePlaybook | None = None
    feed: MatchFeed | None = None
    alerts: list[LiveAlert] = Field(default_factory=list)


class WatchToss(Strict):
    winner_club_id: UUID
    pitch: str
    choice: str | None


class WatchView(Strict):
    """What a spectator sees: public score and feed. No options, commands, plans or playbooks."""
    fixture_id: UUID
    status: str
    over_no: int
    window_ends_at: datetime
    server_time: datetime
    innings: int
    home_club_id: UUID
    away_club_id: UUID
    toss: WatchToss
    feed: MatchFeed
    winner_club_id: UUID | None = None
    reason: str | None = None
    super_overs: int = 0


class PlaybookRule(Strict):
    when: str
    at: int | None = None
    do: str


class PlaybookOut(Strict):
    id: UUID
    name: str
    rules: list[PlaybookRule]
    scope: str
    scope_id: UUID | None = None
    scope_name: str | None = None
    is_default: bool
    version: int
    updated_at: datetime


class PlaybookTrigger(Strict):
    when: str
    side: str
    at: list[int] | None = None
    do: list[str]


class PlaybooksOut(Strict):
    playbooks: list[PlaybookOut]
    active: bool  # false while the `playbooks` flag is off: saved but not yet used in matches
    policy: str
    max_playbooks: int
    max_rules: int
    triggers: list[PlaybookTrigger]
    fields: dict[str, str]


class CreatePlaybook(Strict):
    name: str = Field(max_length=80)
    rules: list[PlaybookRule] = Field(default_factory=list, max_length=50)
    scope: str = "any"
    scope_id: UUID | None = None
    is_default: bool = False


class UpdatePlaybook(Strict):
    expected_version: int
    name: str = Field(max_length=80)
    rules: list[PlaybookRule] = Field(max_length=50)
    scope: str = "any"
    scope_id: UUID | None = None


class PlaybookAction(Strict):
    innings: int
    over: int
    rule: int
    when: str
    at: int | None = None
    do: str
    bowler: str | None = None
    incoming: str | None = None
    outgoing: str | None = None


class PlaybookHistory(Strict):
    fixture_id: UUID
    status: str
    playbook: str | None = None
    actions: list[PlaybookAction]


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


class LeagueInviteIn(Strict):
    club_id: UUID


class LeagueInviteAction(Strict):
    id: UUID
    status: str


class LeagueInvite(Strict):
    id: UUID
    season_id: UUID
    league_name: str
    from_name: str
    capacity: int
    members: int
    seats_left: int
    frequency: int
    private: bool
    recruiting_deadline: datetime | None
    created_at: datetime


class LeagueInvitesOut(Strict):
    items: list[LeagueInvite]


class CompareSide(Strict):
    club_id: UUID
    name: str
    city: str
    squad_size: int
    top11_total: int
    top11_average: int
    age_days: int


class H2HMatch(Strict):
    fixture_id: UUID
    at: datetime
    result_text: str | None
    won: bool | None


class HeadToHead(Strict):
    played: int
    my_wins: int
    their_wins: int
    other: int
    recent: list[H2HMatch]


class CompareOut(Strict):
    me: CompareSide
    them: CompareSide
    head_to_head: HeadToHead


class AdOfferIn(Strict):
    currency: str  # 'purse' | 'coins' | 'scout_trip'
    placement: str


class AdCallback(Strict):
    offer_id: UUID
    provider_txn: str = Field(min_length=4, max_length=200)
    signature: str = Field(min_length=16, max_length=200)


class ScoutChoice(Strict):
    value: str
    label: str


class ScoutBowlingChoice(Strict):
    value: str
    label: str
    roles: list[str]


class ScoutFocusChoice(Strict):
    value: str
    label: str
    note: str


class ScoutOptions(Strict):
    roles: list[str]
    regions: list[str]
    batting_hands: list[ScoutChoice]
    bowling_styles: list[ScoutBowlingChoice]
    focus: list[ScoutFocusChoice]


class ScoutCriteria(Strict):
    role: str | None = Field(default=None, max_length=40)
    region: str | None = Field(default=None, max_length=40)
    batting_hand: str | None = Field(default=None, max_length=10)
    bowling_style: str | None = Field(default=None, max_length=40)
    focus: str | None = Field(default=None, max_length=10)


class ScoutCriteriaView(ScoutCriteria):
    labels: list[str]


class ScoutProspect(Strict):
    id: str
    slot: int
    name: str
    role: str
    age: int
    rating: int
    batting: int
    bowling: int
    fielding: int
    batting_hand: str
    bowling_style: str | None
    region: str
    potential_low: int
    potential_high: int
    signed: bool


class ScoutTrip(Strict):
    id: str
    kind: str
    criteria: ScoutCriteriaView
    fee_coins: int
    sign_price_lakh: int
    policy_version: str
    expires_in_seconds: int
    open: bool
    signed_prospect_id: str | None
    prospects: list[ScoutProspect]


class ScoutExtraTrip(Strict):
    enabled: bool
    used: bool
    unlocked: bool
    can_watch: bool


class ScoutOut(Strict):
    policy_version: str
    fee_coins: int
    sign_price_lakh: int
    prospects_per_trip: int
    week_ends_in_seconds: int
    options: ScoutOptions
    weekly_trip_available: bool
    extra_trip: ScoutExtraTrip
    trips: list[ScoutTrip]


class ScoutTripIn(Strict):
    kind: str = Field(default="weekly", max_length=10)  # 'weekly' | 'ad'
    criteria: ScoutCriteria = Field(default_factory=ScoutCriteria)


class ScoutTripOut(Strict):
    trip: ScoutTrip


class ScoutSignOut(Strict):
    prospect_id: str
    player_id: str
    price_lakh: int


class IdentityOptions(Strict):
    crests: list[str]
    colors: list[str]
    patterns: list[str]
    avatars: list[str]


class IdentityOut(Strict):
    crest: str
    kit_primary: str
    kit_secondary: str
    kit_pattern: str
    avatar: str
    options: IdentityOptions


class IdentityIn(Strict):
    crest: str | None = None
    kit_primary: str | None = None
    kit_secondary: str | None = None
    kit_pattern: str | None = None
    avatar: str | None = None


class TutorialStep(Strict):
    key: str
    title: str
    hint: str
    tab: str
    state: str  # done | todo | locked


class TutorialOut(Strict):
    policy_version: str
    steps: list[TutorialStep]
    done: int
    total: int


class Reputation(Strict):
    score: int
    tier: str
    next_tier_at: int | None


class ClubRecord(Strict):
    played: int
    wins: int
    ties: int
    titles: int


class Achievement(Strict):
    key: str
    title: str
    how: str
    earned: bool
    earned_at: datetime | None


class ProfileOut(Strict):
    policy_version: str
    reputation: Reputation
    record: ClubRecord
    achievements: list[Achievement]


class PublicRecord(ClubRecord):
    runner_ups: int
    win_pct: int | None


class Trophy(Strict):
    kind: Literal["champion", "runner_up"]
    league_name: str
    season_number: int
    at: datetime


class EarnedAchievement(Strict):
    key: str
    title: str
    earned_at: datetime | None


class PublicResult(Strict):
    fixture_id: UUID
    at: datetime
    opponent_id: UUID
    opponent_name: str
    result_text: str | None
    won: bool | None


class PublicPlayer(Strict):
    id: UUID
    name: str
    role: str
    age: int
    rating: int


class ClubPublicOut(Strict):
    """Never balances, transactions, account ids, email, potential or retirement age (CLAUDE.md d)."""
    id: UUID
    name: str
    city: str
    founded_at: datetime
    is_me: bool
    badge: ClubBadge
    reputation: Reputation
    record: PublicRecord
    trophies: list[Trophy]
    achievements: list[EarnedAchievement]
    recent: list[PublicResult]
    top_players: list[PublicPlayer]
    head_to_head: HeadToHead | None


class OppRoleCount(Strict):
    role: str
    count: int


class OppOverview(Strict):
    squad_size: int
    average_rating: int | None
    top_five_rating: int | None
    roles: list[OppRoleCount]


class OppPlayer(Strict):
    """Public identity plus completed-match figures for this club. Never skills, potential or selection."""

    id: UUID
    name: str
    role: str
    age: int
    rating: int
    bowling_style: str | None
    matches: int
    innings: int
    runs: int
    strike_rate: float | None
    average: float | None
    wickets: int
    economy: float | None
    bowl_balls: int
    basis: Literal["matches", "rating"]


class OppSplit(Strict):
    balls: int
    runs: int
    wickets: int
    boundaries: int
    dots: int
    run_rate: float | None
    balls_per_wicket: float | None


class OppPhase(Strict):
    phase: Literal["powerplay", "middle", "death"]
    label: str
    batting: OppSplit
    bowling: OppSplit


class OppDepth(Strict):
    batting_options: int
    strong_batting_options: int
    innings: int
    average_total: int | None
    early_collapses: int
    average_after_collapse: int | None
    early_wickets: int


class OppStyleCount(Strict):
    style: str
    count: int


class OppVariety(Strict):
    pace: int
    spin: int
    specialists: int
    all_rounders: int
    strong_options: int
    styles: list[OppStyleCount]


class OppSample(Strict):
    matches: int
    window: int


class OppClub(Strict):
    id: UUID
    name: str
    city: str
    badge: ClubBadge
    is_me: bool


class OppositionReportOut(Strict):
    """Opposition analysis from public facts and completed matches only. Never the club's XI, bench, order,
    captain, keeper, plans, skills, potential, seed or any forecast (opposition/report.py)."""

    club: OppClub
    record: PublicRecord
    overview: OppOverview
    key_batters: list[OppPlayer]
    key_bowlers: list[OppPlayer]
    batting_depth: OppDepth
    bowling_variety: OppVariety
    phases: list[OppPhase]
    vs_pace: OppSplit
    vs_spin: OppSplit
    recent: list[PublicResult]
    head_to_head: HeadToHead | None
    sample: OppSample


class MatchPrep(Strict):
    xi_ok: bool
    keeper_ok: bool
    bowlers_ok: bool
    tactics_saved: bool
    ready: bool


class DeskNextMatch(Strict):
    fixture_id: UUID
    season_id: UUID
    league_name: str
    stage: str
    round: int
    scheduled_at: datetime
    status: str
    side: str
    home_name: str
    away_name: str
    opponent_name: str
    opponent_id: UUID
    opponent_abbr: str
    opponent_badge: ClubBadge
    prep: MatchPrep


class DeskLastResult(Strict):
    fixture_id: UUID
    season_id: UUID
    league_name: str
    opponent_name: str
    outcome: str
    my_score: str
    their_score: str
    at: datetime


class DeskAttention(Strict):
    key: str
    priority: int
    title: str
    reason: str
    action_label: str
    route: str
    count: int


class DeskOverview(Strict):
    squad_size: int
    max_squad: int
    purse_available: int
    purse_reserved: int
    coins: int
    form: list[str]
    active_competitions: int
    reputation_tier: str
    reputation_score: int


class DeskActivity(Strict):
    kind: str
    title: str
    detail: str
    at: datetime
    route: str | None
    player_id: UUID | None


class DeskQuickAction(Strict):
    key: str
    label: str
    route: str


class DeskOut(Strict):
    badge: ClubBadge
    next_match: DeskNextMatch | None
    last_result: DeskLastResult | None
    attention: list[DeskAttention]
    overview: DeskOverview
    activity: list[DeskActivity]
    quick_actions: list[DeskQuickAction]


# Market intelligence (MI-01..12): read-only buyer guidance. Aggregate prices only; no club, bidder or
# maximum of anyone else, and never a player's private retirement age.
class Comparable(Strict):
    player_id: UUID
    name: str
    role: str
    age: int
    rating: int
    price_lakh: int
    sold_at: datetime


class InsightBudget(Strict):
    purse_available: int
    purse_reserved: int
    held_here: int
    min_next_bid_lakh: int
    squad_size: int
    squad_max: int


class InsightDevelopment(Strict):
    rating: int
    potential: int
    room: int
    xp_per_session: int
    prime_years_left: int
    declining: bool
    max_gain_per_cycle: int
    note: str


class InsightFit(Strict):
    role: str
    owned_in_role: int
    template_in_role: int
    rank_in_role: int


class InsightReplacement(Strict):
    player_id: UUID
    name: str
    age: int
    rating: int
    deltas: dict[str, int]


class InsightRisk(Strict):
    code: str
    severity: Literal["info", "warn"]
    text: str


class AuctionInsight(Strict):
    auction_id: UUID
    player_id: UUID
    valuation: TypicalPrice
    comparables: list[Comparable]
    budget: InsightBudget
    development: InsightDevelopment
    fit: InsightFit
    replacement: InsightReplacement | None
    risks: list[InsightRisk]


class ComparePlayer(Strict):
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
    mine: bool
    auction_id: UUID | None


class PlayerCompareOut(Strict):
    players: list[ComparePlayer]


class TrendWeek(Strict):
    weeks_ago: int
    sales: int
    median_lakh: int | None


class TrendCell(Strict):
    role: str
    band: str
    sales: int
    median_lakh: int | None
    by_week: list[TrendWeek]


class MarketTrends(Strict):
    weeks: int
    min_sales: int
    cells: list[TrendCell]


class TransferReviewItem(Strict):
    player_id: UUID
    name: str
    role: str
    age: int
    rating_now: int
    bought_lakh: int
    bought_at: datetime
    status: Literal["in_squad", "sold", "left"]
    skill_points_gained: int
    sold_lakh: int | None
    sold_at: datetime | None
    net_lakh: int | None
    value_now_lakh: int | None


class TransferReview(Strict):
    items: list[TransferReviewItem]
    note: str


# Detailed player profile. Potential and the attribute values are null unless the player is the caller's
# own or in an open auction. Hand, bowling style and region are derived identity, with no match effect.
class ProfileAttr(Strict):
    key: str
    label: str
    value: int | None
    effect: str


class ProfileGroup(Strict):
    name: str
    attributes: list[ProfileAttr]


class ProfileFranchise(Strict):
    kind: Literal["club", "pool", "retired"]
    club_id: UUID | None
    name: str


class ProfileTraining(Strict):
    sessions: int
    points_gained: int
    last_at: datetime | None
    xp_per_session: int


class ProfileSpecialisation(Strict):
    code: SpecialisationCode
    group: Literal["batting", "bowling", "all_rounder"]
    label: str
    effect: str


class PlayerProfileOut(Strict):
    id: UUID
    name: str
    age: int
    role: str
    secondary_role: str | None
    batting_hand: Literal["Right", "Left"]
    bowling_style: str | None
    region: str
    nationality: str | None = None  # ISO alpha-2 (overseas rule); region above is fictional flavour
    identity_note: str
    rating: int
    potential: int | None
    stage: str | None
    franchise: ProfileFranchise
    mine: bool
    auction_id: UUID | None
    full: bool
    tradable: bool | None
    groups: list[ProfileGroup]
    training: ProfileTraining | None
    specialisations: list[ProfileSpecialisation] | None  # None where the attribute sheet is hidden
    specialisation_note: str


# --- Post-match analysis (spec 18, policy analysis-v1). Facts only; the viewer's own tactics only. ---

class MatchHistoryItem(CalendarItem):
    analysis: Literal["full", "totals", "none"]


class AnBatter(Strict):
    id: str
    name: str
    runs: int
    balls: int
    fours: int
    sixes: int
    strike_rate: float | None
    out: bool
    dismissal: str | None
    bowler: str | None


class AnBowler(Strict):
    id: str
    name: str
    balls: int
    overs: str
    runs: int
    wickets: int
    economy: float | None
    dots: int | None
    wides: int | None
    no_balls: int | None


class AnExtras(Strict):
    wides: int
    no_balls: int
    byes: int
    leg_byes: int


class AnPhase(Strict):
    phase: Literal["powerplay", "middle", "death"]
    runs: int
    wickets: int
    balls: int
    boundaries: int
    dots: int
    run_rate: float | None


class AnWicket(Strict):
    wicket: int
    runs: int
    over: str
    player: str
    dismissal: str
    bowler: str | None
    phase: str
    needed: int | None = None
    balls_left: int | None = None


class AnPartnership(Strict):
    wicket: int
    batters: list[str]
    runs: int
    balls: int
    unbroken: bool


class AnOver(Strict):
    over: int
    bowler: str
    runs: int
    wickets: int
    total: int
    total_wickets: int
    run_rate: float | None
    required_rate: float | None


class AnInnings(Strict):
    batting_club_id: UUID
    runs: int
    wickets: int
    balls: int
    overs: str
    run_rate: float | None
    target: int | None
    extras: int
    extras_detail: AnExtras | None
    batters: list[AnBatter]
    did_not_bat: list[str]
    bowlers: list[AnBowler]
    phases: list[AnPhase]
    fall_of_wickets: list[AnWicket]
    partnerships: list[AnPartnership]
    progression: list[AnOver]


class AnTurningPoint(Strict):
    innings: int
    over: int
    batting: str
    batting_club_id: UUID
    bowler: str
    runs: int
    wickets: int
    score: str
    required_before: float | None
    required_after: float | None


class AnTacticOver(Strict):
    innings: int
    over: int
    role: Literal["bat", "bowl"]
    intent: str
    bowler: str | None
    runs: int
    wickets: int


class AnIntentGroup(Strict):
    role: Literal["bat", "bowl"]
    intent: str
    overs: int
    runs: int
    wickets: int
    runs_per_over: float


class AnImpact(Strict):
    incoming: str | None
    outgoing: str | None


class AnTactics(Strict):
    """The viewer's own instructions as they were in effect, over by over. Never the opponent's."""
    overs: list[AnTacticOver]
    by_intent: list[AnIntentGroup]
    impact: list[AnImpact]
    playbook_actions: int


class AnRecord(Strict):
    matches: int
    runs_per_innings: float | None
    strike_rate: float | None
    wickets_per_match: float
    economy: float | None


class AnPlayer(Strict):
    id: str
    name: str
    role: str | None
    batted: bool
    runs: int
    balls: int
    strike_rate: float | None
    out: bool
    bowl_balls: int
    bowl_overs: str
    bowl_runs: int
    wickets: int
    economy: float | None
    impact_score: int
    potm: bool
    before: AnRecord | None


class AnEdge(Strict):
    phase: str
    you: dict[str, int]
    them: dict[str, int]
    run_margin: int
    wicket_margin: int


class AnTopBatter(Strict):
    id: str
    name: str
    runs: int
    balls: int


class AnTopBowler(Strict):
    id: str
    name: str
    wickets: int
    runs: int
    overs: str


class AnDecisive(Strict):
    club_id: UUID
    name: str
    top_batter: AnTopBatter | None
    top_bowler: AnTopBowler | None


class AnPotm(Strict):
    id: str
    name: str
    club_id: UUID
    score: int
    rubric: str
    rule: str


class AnScore(Strict):
    club_id: UUID
    name: str
    score: str
    overs: str


class AnSummary(Strict):
    winner_club_id: UUID | None
    outcome: str
    result: str | None
    scores: list[AnScore]
    decisive: list[AnDecisive]
    player_of_the_match: AnPotm | None


class MatchAnalysis(Strict):
    fixture_id: UUID
    policy: str
    detail: Literal["full", "totals"]
    home_club_id: UUID
    away_club_id: UUID
    home_name: str
    away_name: str
    summary: AnSummary
    innings: list[AnInnings]
    turning_points: list[AnTurningPoint]
    turning_rule: str
    tactics: AnTactics
    players: list[AnPlayer]
    phase_edges: list[AnEdge]
