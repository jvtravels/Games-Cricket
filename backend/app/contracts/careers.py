"""Career DTOs. Public cricket facts only: no potential, retire age, growth, emails or balances."""
from datetime import datetime
from typing import Literal
from uuid import UUID

from app.contracts.v1 import Strict

AwardKind = Literal["potm", "season_most_runs", "season_most_wickets", "season_player"]


class CareerTotals(Strict):
    matches: int
    innings: int
    not_outs: int
    runs: int
    balls: int
    fours: int
    sixes: int
    fifties: int
    hundreds: int
    high_score: int | None
    high_score_not_out: bool
    bowl_balls: int
    bowl_runs: int
    wickets: int
    best_wickets: int | None
    best_runs: int | None
    potm: int
    titles: int


class FranchiseSpell(Strict):
    club_id: UUID
    club: str | None
    since: datetime
    until: datetime | None
    matches: int
    runs: int
    wickets: int


class TransferOut(Strict):
    kind: Literal["joined", "auction", "trade", "release", "retirement"]
    at: datetime
    from_club_id: UUID | None
    from_club: str | None
    to_club_id: UUID | None
    to_club: str | None
    price_lakh: int | None


class AwardOut(Strict):
    kind: AwardKind
    season_id: UUID
    fixture_id: UUID | None
    value: int
    at: datetime
    club: str | None


class MilestoneOut(Strict):
    kind: str
    fixture_id: UUID | None
    reached_at: datetime


class TitleOut(Strict):
    season_id: UUID
    club_id: UUID
    club: str
    league: str
    season_number: int
    at: datetime


class MatchLine(Strict):
    fixture_id: UUID
    played_at: datetime
    club_id: UUID
    club: str
    batted: bool
    runs: int
    balls: int
    out: bool
    bowl_balls: int
    bowl_runs: int
    wickets: int
    potm: bool
    won: bool


class CareerOut(Strict):
    id: UUID
    name: str
    role: str
    age: int
    status: str
    club_id: UUID | None
    retired_at: datetime | None
    phase: Literal["development", "prime", "decline", "retired"]
    phase_policy: str
    next_ageing_at: datetime | None   # the next global ageing instant; None unless owned or in the pool
    totals: CareerTotals
    franchises: list[FranchiseSpell]
    transfers: list[TransferOut]
    awards: list[AwardOut]
    milestones: list[MilestoneOut]
    titles: list[TitleOut]
    recent: list[MatchLine]


class RetiredPlayer(Strict):
    id: UUID
    name: str
    role: str
    age: int
    retired_at: datetime
    last_club_id: UUID | None
    last_club: str | None
    matches: int
    runs: int
    wickets: int
    titles: int
    high_score: int | None


class RetiredPage(Strict):
    items: list[RetiredPlayer]
    next_before: datetime | None


class SeasonAward(Strict):
    kind: AwardKind
    player_id: UUID
    player: str
    club_id: UUID | None
    club: str | None
    fixture_id: UUID | None
    value: int


FormLabel = Literal["hot", "good", "neutral", "poor", "cold"]


class FormSummary(Strict):
    """Player form (policy form-v1): derived from public match facts only."""
    policy: str
    label: FormLabel
    label_text: str
    score: float
    trend: Literal["up", "down", "flat"]
    batting: float | None
    bowling: float | None
    sample: int
    min_matches: int
    days_since: float | None
    reason: str


class FormMatch(Strict):
    fixture_id: UUID
    played_at: datetime
    opponent: str
    won: bool
    batted: bool
    runs: int
    balls: int
    out: bool
    bowl_balls: int
    bowl_runs: int
    wickets: int
    bat_score: float | None
    bowl_score: float | None
    score: float | None


class PlayerFormOut(FormSummary):
    player_id: UUID
    name: str
    role: str
    last5: list[FormMatch]


class ClubFormItem(FormSummary):
    player_id: UUID


class ClubFormOut(Strict):
    policy: str
    items: list[ClubFormItem]
