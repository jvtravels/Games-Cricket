"""Support report DTOs (screen 48). A player sees only their own reports; staff see the report and the
reporting account and club ids, never an email, auth subject or balance."""
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, StringConstraints, field_validator

from app.contracts.v1 import Strict

SupportCategory = Literal["bug", "player_conduct", "account", "payment_question", "offensive_name", "other"]
SupportStatus = Literal["open", "resolved"]
MESSAGE_MIN, MESSAGE_MAX = 10, 2000


class NewSupportReport(Strict):
    category: SupportCategory
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=MESSAGE_MIN, max_length=MESSAGE_MAX)]
    fixture_id: UUID | None = None
    subject_club_id: UUID | None = None
    subject_league_id: UUID | None = None

    @field_validator("message")
    @classmethod
    def _printable(cls, v: str) -> str:
        # Newlines and tabs are fine; other control characters (NUL above all) are refused.
        if any(ord(ch) < 32 and ch not in "\n\t" for ch in v):
            raise ValueError("message contains control characters")
        return v


class SupportReportOut(Strict):
    id: UUID
    category: SupportCategory
    message: str
    fixture_id: UUID | None
    subject_club_id: UUID | None
    subject_league_id: UUID | None = None
    status: SupportStatus
    created_at: datetime
    resolved_at: datetime | None


class SupportReportList(Strict):
    items: list[SupportReportOut]


class StaffSupportReport(SupportReportOut):
    account_id: UUID
    club_id: UUID | None
    club_name: str | None
    subject_club_name: str | None = None
    subject_account_id: UUID | None = None
    subject_league_name: str | None = None


class StaffSupportReportList(Strict):
    items: list[StaffSupportReport]
    open_total: int = Field(ge=0)
