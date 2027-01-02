"""Regression: the API image (python:3.12-slim on current Debian) ships zone files without the legacy alias
names, so a browser reporting "Asia/Calcutta" got "Unknown time zone." on Play Now and Create league.
The tzdata package is a real dependency so zone lookups never depend on the host's zone files."""
import zoneinfo

import pytest

from app.domains.leagues.schedule import matchdays
from app.domains.leagues.service import _validate


@pytest.fixture
def no_system_zones():  # type: ignore[no-untyped-def]
    old = zoneinfo.TZPATH
    zoneinfo.reset_tzpath(to=[])  # as if the host had no zone files at all
    zoneinfo.ZoneInfo.clear_cache()
    yield
    zoneinfo.reset_tzpath(to=old)
    zoneinfo.ZoneInfo.clear_cache()


@pytest.mark.parametrize("tz", ["Asia/Calcutta", "Asia/Kolkata", "Asia/Katmandu", "Asia/Saigon", "UTC"])
def test_legacy_and_canonical_zone_names_validate_without_host_zone_files(no_system_zones, tz: str) -> None:  # type: ignore[no-untyped-def]
    _validate(6, 2, tz, 1140)


def test_schedule_works_for_a_legacy_zone_name_without_host_zone_files(no_system_zones) -> None:  # type: ignore[no-untyped-def]
    from datetime import UTC, datetime
    days = matchdays(datetime(2027, 1, 2, 12, 0, tzinfo=UTC), "Asia/Calcutta", 1140, 2, 2)
    assert [d.isoformat() for d in days] == ["2027-01-06T13:30:00+00:00", "2027-01-09T13:30:00+00:00"]
