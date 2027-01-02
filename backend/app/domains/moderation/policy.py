"""Moderation policy. Versioned like the economic policies: a change to any value gets a new version string, and
every moderation action records the version it was taken under."""
from dataclasses import dataclass


@dataclass(frozen=True)
class ModerationPolicy:
    version: str
    strike_window_days: int  # strikes older than this no longer count towards a suspension
    suspend_after_strikes: int  # strikes inside the window needed before a non-severe suspension


MODERATION_POLICY = ModerationPolicy(version="mod-v1", strike_window_days=90, suspend_after_strikes=3)
