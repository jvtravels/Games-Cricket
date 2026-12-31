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
