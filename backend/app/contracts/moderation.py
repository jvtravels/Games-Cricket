"""Moderation DTOs (staff console and the owner's one-time rename). Never an email, auth subject or balance."""
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import StringConstraints

from app.contracts.v1 import Strict

Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=500)]
ActionKind = Literal["club_rename", "league_rename", "league_unlist", "suspend", "unsuspend", "ads_block",
                     "ads_unblock"]


class ModerationIn(Strict):
    reason: Reason
    report_id: UUID | None = None


class SuspendIn(ModerationIn):
    severe: bool = False


class ModerationActionOut(Strict):
    id: UUID
    kind: ActionKind
    target_account_id: UUID | None
    club_id: UUID | None
    league_id: UUID | None
    report_id: UUID | None
    reason: str
    old_value: str | None
    new_value: str | None
    strike: bool
    severe: bool
    policy_version: str
    at: datetime


class ModClubHit(Strict):
    id: UUID
    name: str
    city: str
    account_id: UUID | None
    account_status: str | None
    rename_allowed: bool
    strikes: int


class ModClubList(Strict):
    items: list[ModClubHit]


class ModLeagueHit(Strict):
    id: UUID
    name: str
    visibility: str
    commissioner_club_id: UUID
    commissioner_club_name: str
    commissioner_account_id: UUID | None
    account_status: str | None
    strikes: int


class ModLeagueList(Strict):
    items: list[ModLeagueHit]


class OwnRenameIn(Strict):
    name: Annotated[str, StringConstraints(min_length=1, max_length=64)]


class OwnRenameOut(Strict):
    id: UUID
    name: str
    city: str
    version: int
    rename_allowed: bool
