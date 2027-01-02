"""API error model (PRODUCTION_CONTRACT section 7): {code,message,correlation_id,details,retryable}."""
from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any


class Reason(StrEnum):
    INSUFFICIENT_FUNDS = "INSUFFICIENT_FUNDS"
    STALE_VERSION = "STALE_VERSION"
    IDEMPOTENCY_KEY_REUSED = "IDEMPOTENCY_KEY_REUSED"
    FEATURE_DISABLED = "FEATURE_DISABLED"
    UNAUTHENTICATED = "UNAUTHENTICATED"
    FORBIDDEN = "FORBIDDEN"
    NOT_FOUND = "NOT_FOUND"
    MATCH_WINDOW_CLOSED = "MATCH_WINDOW_CLOSED"
    MATCH_LOCKED = "MATCH_LOCKED"
    INVALID = "INVALID"
    RETRYABLE = "RETRYABLE"
    RATE_LIMITED = "RATE_LIMITED"
    ALREADY_TRAINED = "ALREADY_TRAINED"
    AUCTION_CLOSED = "AUCTION_CLOSED"
    BID_TOO_LOW = "BID_TOO_LOW"
    NO_SLOT = "NO_SLOT"
    STARTER_LOCK = "STARTER_LOCK"
    ROSTER_INVALID = "ROSTER_INVALID"
    OVERSEAS_LIMIT = "OVERSEAS_LIMIT"
    ALREADY_LISTED = "ALREADY_LISTED"
    BIDS_EXIST = "BIDS_EXIST"
    BUY_NOW_UNAVAILABLE = "BUY_NOW_UNAVAILABLE"
    ALREADY_MEMBER = "ALREADY_MEMBER"
    SEASON_FULL = "SEASON_FULL"
    SEASON_CLOSED = "SEASON_CLOSED"
    SEASON_CAP = "SEASON_CAP"
    TRADE_CLOSED = "TRADE_CLOSED"
    TRADE_CAP = "TRADE_CAP"
    NO_UPGRADE_POSSIBLE = "NO_UPGRADE_POSSIBLE"
    DELETE_BLOCKED = "DELETE_BLOCKED"
    ALREADY_CLAIMED = "ALREADY_CLAIMED"
    ALREADY_OWNED = "ALREADY_OWNED"
    NOT_OWNED = "NOT_OWNED"
    FRIEND_CONFLICT = "FRIEND_CONFLICT"
    SCOUT_CLOSED = "SCOUT_CLOSED"
    SCOUT_EXPIRED = "SCOUT_EXPIRED"
    SCOUT_LIMIT = "SCOUT_LIMIT"
    GUEST_RESTRICTED = "GUEST_RESTRICTED"


@dataclass
class ApiError(Exception):
    status: int
    code: Reason
    message: str
    retryable: bool = False
    details: dict[str, Any] = field(default_factory=dict)

    def body(self, correlation_id: str) -> dict[str, Any]:
        return {
            "code": self.code.value,
            "message": self.message,
            "correlation_id": correlation_id,
            "details": self.details,
            "retryable": self.retryable,
        }
