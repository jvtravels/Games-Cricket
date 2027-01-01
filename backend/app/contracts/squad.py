"""Squad management DTOs: analysis, recommended XI, saved line-ups and per-league line-ups."""
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field

from app.contracts.v1 import Strict

Severity = Literal["high", "medium", "low"]


class Capacity(Strict):
    count: int
    min: int
    max: int
    can_sell: bool
    can_buy: bool


class RoleCount(Strict):
    role: str
    group: str
    count: int
    in_xi: int
    typical_in_xi: int


class Groups(Strict):
    batting: int
    keeping: int
    all_rounder: int
    bowling: int


class Strength(Strict):
    squad_rating: int | None
    xi_rating: int | None
    batting: int | None
    bowling: int | None
    fielding: int | None


class Weakness(Strict):
    code: str
    severity: Severity
    message: str


class Brief(Strict):
    id: UUID
    name: str
    role: str
    rating: int


class Cover(Strict):
    starter: Brief
    replacement: Brief | None
    cover: Literal["same_role", "same_kind", "none"]
    drop: int | None


class Pick(Brief):
    why: str


class Changes(Strict):
    added: list[UUID]  # in the recommendation, not in your XI
    removed: list[UUID]  # in your XI, not in the recommendation


class Recommended(Strict):
    variant: Literal["balanced", "spin", "pace"]
    xi: list[Pick]
    bench: list[Brief]
    changes: Changes


class FormPick(Strict):
    id: UUID
    name: str
    role: str
    rating: int
    label: Literal["hot", "good", "neutral", "poor", "cold"]
    label_text: str
    score: float
    why: str


class FormAdvice(Strict):
    """Selection hints from form (policy form-v1). Advice only: the XI never changes by itself."""
    policy: str
    in_form_unpicked: list[FormPick]
    out_of_form_picked: list[FormPick]
    in_form_picked: int
    note: str


class SquadAnalysis(Strict):
    capacity: Capacity
    roles: list[RoleCount]
    groups: Groups
    strength: Strength
    lineup_valid: bool
    problems: list[str]
    weaknesses: list[Weakness]
    bench: list[Cover]
    recommended: Recommended | None
    form: FormAdvice
    note: str


class PresetLeague(Strict):
    league_id: UUID
    name: str


class PresetOut(Strict):
    id: UUID
    name: str
    xi: list[UUID]
    bench: list[UUID]
    valid: bool
    problems: list[str]
    leagues: list[PresetLeague]
    updated_at: datetime


class LeagueLineup(Strict):
    league_id: UUID
    name: str
    preset_id: UUID | None


class PresetList(Strict):
    items: list[PresetOut]
    max: int
    leagues: list[LeagueLineup]


class NewPreset(Strict):
    """Without xi and bench, saves the current main line-up."""
    name: str = Field(min_length=1, max_length=30)
    xi: list[UUID] | None = Field(default=None, max_length=11)
    bench: list[UUID] | None = Field(default=None, max_length=5)


class EditPreset(Strict):
    name: str | None = Field(default=None, min_length=1, max_length=30)
    xi: list[UUID] | None = Field(default=None, max_length=11)
    bench: list[UUID] | None = Field(default=None, max_length=5)


class ApplyPreset(Strict):
    expected_roster_version: int


class AssignLeague(Strict):
    preset_id: UUID | None  # null = use the main line-up in this league
