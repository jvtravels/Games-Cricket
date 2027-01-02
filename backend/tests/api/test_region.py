"""Country and display currency (region-v1): picked when the club is created, changeable later in Settings.

Display only: the purse stays one integer unit for every player, so nothing here may touch the ledger."""
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.api.conftest import auth


def _key() -> dict[str, str]:
    return {"Idempotency-Key": f"k-{uuid.uuid4().hex}"}


def _club(client: TestClient, t: str, **extra: str) -> dict:  # type: ignore[type-arg]
    body = {"name": f"Region {uuid.uuid4().hex[:8]}", "city": "Leeds", **extra}
    r = client.post("/v1/clubs", json=body, headers={**auth(t), **_key()})
    assert r.status_code == 201, r.text
    return r.json()  # type: ignore[no-any-return]


def test_new_account_has_no_region_yet(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    me = client.get("/v1/me", headers=auth(token())).json()
    assert me["country"] is None and me["currency"] is None


def test_country_at_club_creation_sets_its_default_currency(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    _club(client, t, country="GB")
    me = client.get("/v1/me", headers=auth(t)).json()
    assert (me["country"], me["currency"]) == ("GB", "GBP")


def test_club_creation_without_country_still_works(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()  # an older web build that does not send a country yet
    _club(client, t)
    me = client.get("/v1/me", headers=auth(t)).json()
    assert me["club"] is not None and me["country"] is None


def test_unknown_country_at_club_creation_is_refused(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    for bad in ("ZZ", "gb", "GBR", ""):
        r = client.post("/v1/clubs", json={"name": f"Bad {uuid.uuid4().hex[:8]}", "city": "Leeds", "country": bad},
                        headers={**auth(t), **_key()})
        assert r.status_code == 422, (bad, r.text)
    assert client.get("/v1/me", headers=auth(t)).json()["club"] is None


def test_change_region_later(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    _club(client, t, country="IN")
    r = client.put("/v1/me/region", json={"country": "AU", "currency": "AUD"}, headers=auth(t))
    assert r.status_code == 200, r.text
    assert r.json() == {"country": "AU", "currency": "AUD"}
    # any listed currency may go with any country (an expat can keep home money)
    r = client.put("/v1/me/region", json={"country": "AE", "currency": "INR"}, headers=auth(t))
    assert r.status_code == 200 and r.json() == {"country": "AE", "currency": "INR"}
    me = client.get("/v1/me", headers=auth(t)).json()
    assert (me["country"], me["currency"]) == ("AE", "INR")


def test_change_region_is_validated(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    for body in ({"country": "ZZ", "currency": "USD"}, {"country": "US", "currency": "XYZ"},
                 {"country": "us", "currency": "USD"}, {"country": "US"}, {"country": "US", "currency": "USD", "x": 1}):
        r = client.put("/v1/me/region", json=body, headers=auth(t))
        assert r.status_code == 422, (body, r.text)
    assert client.put("/v1/me/region", json={"country": "US", "currency": "USD"}).status_code == 401


def test_guest_can_set_region(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token(is_anonymous=True)
    r = client.put("/v1/me/region", json={"country": "NZ", "currency": "NZD"}, headers=auth(t))
    assert r.status_code == 200, r.text


def test_region_never_touches_money(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token()
    _club(client, t, country="IN")
    def money() -> dict:  # type: ignore[type-arg]
        w = client.get("/v1/wallet", headers=auth(t)).json()
        w.pop("server_time", None)
        return w  # type: ignore[no-any-return]
    before = money()
    with engine.begin() as c:
        n0 = c.execute(text("select count(*) from journal_tx")).scalar_one()
    assert client.put("/v1/me/region", json={"country": "US", "currency": "USD"}, headers=auth(t)).status_code == 200
    assert money() == before
    with engine.begin() as c:
        assert c.execute(text("select count(*) from journal_tx")).scalar_one() == n0


def test_region_is_in_export_and_not_on_public_profile(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    club = _club(client, t, country="ZA")
    exp = client.get("/v1/me/export", headers=auth(t))
    assert exp.status_code == 200, exp.text
    assert exp.json()["account"]["country"] == "ZA" and exp.json()["account"]["currency"] == "ZAR"
    viewer = token()
    _club(client, viewer)
    pub = client.get(f"/v1/clubs/{club['id']}/public", headers=auth(viewer))
    assert pub.status_code == 200, pub.text
    assert '"country"' not in pub.text and '"currency"' not in pub.text and "ZAR" not in pub.text
