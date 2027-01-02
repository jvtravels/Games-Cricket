"""Market discovery DTOs: search criteria (shared by live search and saved searches), watchlist, saved searches."""
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field, model_validator

from app.contracts.v1 import AuctionOut, AuctionPage, Strict

Role = Literal["Opener", "Anchor", "Middle order", "Finisher", "Wicketkeeper", "All-rounder", "Fast bowler",
               "Spinner"]
Sort = Literal["ending", "price_asc", "rating_desc", "potential_desc", "age_asc", "fit", "recent"]
Status = Literal["all", "ending_soon", "watched", "leading"]
Source = Literal["all", "peer", "system"]
BatHand = Literal["left", "right"]
# A single bowling type, or "pace" / "spin" for any type in that group.
BowlStyle = Literal["right_arm_fast", "left_arm_fast", "right_arm_medium", "off_spin", "leg_spin",
                    "left_arm_orthodox", "left_arm_wrist", "pace", "spin"]
Stat = Field(default=None, ge=0, le=99)


class MarketCriteria(Strict):
    """Every field is optional; an empty object means every open auction. Ranges are inclusive."""
    role: Role | None = None
    age_min: int | None = Field(default=None, ge=15, le=50)
    age_max: int | None = Field(default=None, ge=15, le=50)
    rating_min: int | None = Stat
    rating_max: int | None = Stat
    potential_min: int | None = Stat
    potential_max: int | None = Stat
    price_min: int | None = Field(default=None, ge=0, le=20000)
    price_max: int | None = Field(default=None, ge=0, le=20000)
    batting_min: int | None = Stat
    bowling_min: int | None = Stat
    fielding_min: int | None = Stat
    power_min: int | None = Stat
    accuracy_min: int | None = Stat
    composure_min: int | None = Stat
    pace_handling_min: int | None = Stat
    spin_handling_min: int | None = Stat
    bat_hand: BatHand | None = None
    bowl_style: BowlStyle | None = None
    status: Status = "all"
    source: Source = "all"
    fit: bool = False
    sort: Sort = "ending"

    @model_validator(mode="after")
    def _ranges(self) -> "MarketCriteria":
        for lo, hi in (("age_min", "age_max"), ("rating_min", "rating_max"),
                       ("potential_min", "potential_max"), ("price_min", "price_max")):
            a, b = getattr(self, lo), getattr(self, hi)
            if a is not None and b is not None and a > b:
                raise ValueError(f"{lo} must not be above {hi}")
        return self


class NewSavedSearch(Strict):
    name: str = Field(min_length=1, max_length=40)
    criteria: MarketCriteria


class SavedSearchOut(Strict):
    id: UUID
    name: str
    criteria: MarketCriteria
    new_count: int
    match_count: int
    created_at: datetime
    last_seen_at: datetime


class WatchIn(Strict):
    """Optional body of PUT .../watch. Watching opts in to the "ending soon" reminder unless switched off."""
    ending_alert: bool = True


class WatchOut(Strict):
    auction_id: UUID
    watched: bool
    ending_alert: bool


class WatchedAuctionOut(AuctionOut):
    ending_alert: bool


class MarketPage(AuctionPage):
    """A search page. `needs` (roles the club is short of, most needed first) is filled only when the
    search used squad fit, so the client can explain an empty "fits my squad" result."""
    needs: list[str] | None = None


class MarketQuery(MarketCriteria):
    """Live search: the criteria plus paging. Unknown query parameters are refused."""
    limit: int = Field(default=20, ge=1, le=50)
    cursor: str | None = Field(default=None, max_length=400)
