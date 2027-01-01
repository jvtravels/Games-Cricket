"""Guest inactivity policy (founder decision 2027-01-01: warn, then release). Kept free of heavy imports because
the request authenticator reads it on every call. Changing a number means a new version string."""
from dataclasses import dataclass


@dataclass(frozen=True)
class Policy:
    version: str
    warn_after_days: int       # a guest who comes back after this long away is told the release date
    release_after_days: int    # a guest club untouched this long goes back to the pool
    seen_every_minutes: int    # activity is written at most this often per account
    notice_hours: int          # how long the warning stays on screen after the visit that raised it
    batch: int                 # releases per sweep


POLICY = Policy(version="guest-release-v1", warn_after_days=23, release_after_days=30, seen_every_minutes=10,
                notice_hours=72, batch=20)
