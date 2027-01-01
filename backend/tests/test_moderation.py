import pytest

from app.core.errors import ApiError
from app.core.moderation import check_name


@pytest.mark.parametrize("bad", ["Admin XI", "4dm1n", "IPL Stars", "Boundary Staff", "F u c k Club",
                                 "Sh1t Happens", "B.C.C.I", "Mumbai Indians", "SUPPORT"])
def test_blocked(bad: str) -> None:
    with pytest.raises(ApiError) as e:
        check_name(bad, "name")
    assert e.value.status == 422 and e.value.details == {"field": "name"}


@pytest.mark.parametrize("ok", ["Triple Strikers", "Pune Panthers", "Classic Chiplets", "Night Owls",
                                "Assam Rhinos", "Mumbai"])
def test_allowed(ok: str) -> None:
    check_name(ok, "name")


def test_hex_test_names_can_be_refused_so_fixtures_use_digits() -> None:
    """Regression for a flaky CI failure: a random hex fixture name hit the "icc" brand through leetspeak.
    docs/ENGINEERING_RULES.md (backend rule 4) says fixtures use digits; this keeps both halves true."""
    with pytest.raises(ApiError):
        check_name("Club 1cc98f964c", "name")
    blocked = ("admin", "moderator", "support", "staff", "official", "ipl", "icc", "bcci", "fuck", "shit",
               "rape", "porn", "randi", "harami", "gandu", "slut")
    digit_letters = set("oieast")  # what 0 1 3 4 5 7 fold to; other digits stay digits
    assert all(not set(t) <= digit_letters for t in blocked)
    for n in ("000000000000", "111111111111", "314159265358", "701534701534", "555377700111"):
        check_name(f"Club {n}", "name")
