import uuid

from fastapi.testclient import TestClient

from tests.api.conftest import auth


def _club(client: TestClient, tok: str) -> str:
    r = client.post("/v1/clubs", json={"name": f"Guest {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(tok, "club-key-0001"))
    assert r.status_code == 201, r.text
    return str(r.json()["id"])


def test_guest_can_create_a_club_and_look_around(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token(is_anonymous=True)
    _club(client, t)
    assert client.get("/v1/club/roster", headers=auth(t)).status_code == 200
    assert client.get("/v1/market/auctions", headers=auth(t)).status_code == 200
    assert client.get("/v1/wallet", headers=auth(t)).status_code == 200


def test_guest_cannot_spend_trade_or_join(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token(is_anonymous=True)
    _club(client, t)
    blocked = [
        ("/v1/market/auctions", {"player_id": str(uuid.uuid4()), "reserve_lakh": 100, "duration_hours": 24}),
        (f"/v1/market/auctions/{uuid.uuid4()}/cancel", {}),
        (f"/v1/market/auctions/{uuid.uuid4()}/buy-now", {}),
        (f"/v1/trades/{uuid.uuid4()}/decline", {}),
        ("/v1/leagues/play-now", {}),
        ("/v1/grants/claim", {}),
        ("/v1/daily/claim", {}),
        ("/v1/friends/requests", {"club_name": "Some Club"}),
    ]
    for path, body in blocked:
        r = client.post(path, json=body, headers=auth(t, uuid.uuid4().hex))
        assert r.status_code == 403 and r.json()["code"] == "GUEST_RESTRICTED", (path, r.status_code, r.text)


def test_same_login_after_email_link_is_a_full_account(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    sub = uuid.uuid4().hex
    guest = token(sub=sub, is_anonymous=True)
    cid = _club(client, guest)
    full = token(sub=sub)  # Supabase keeps the same user id when a guest adds an email
    assert client.get("/v1/me", headers=auth(full)).json()["club"]["id"] == cid
    r = client.post("/v1/friends/requests", json={"club_name": "Nobody Home"}, headers=auth(full, uuid.uuid4().hex))
    assert r.status_code != 403  # past the guest gate (404 or 422 is fine here)


def test_a_false_or_missing_guest_claim_is_not_a_guest(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    for claim in (False, None):
        t = token(is_anonymous=claim)
        _club(client, t)
        r = client.post("/v1/grants/claim", json={}, headers=auth(t, uuid.uuid4().hex))
        assert r.json().get("code") != "GUEST_RESTRICTED"


def test_guest_may_arrange_their_own_squad(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    """Routes outside the shared guard are checked by hand: lineup and training shape only the guest's own
    club, touch no shared market or economy, and carry over when an email is added."""
    t = token(is_anonymous=True)
    _club(client, t)
    pid = client.get("/v1/club/roster", headers=auth(t)).json()["players"][0]["id"]
    st = client.get(f"/v1/players/{pid}/training", headers=auth(t)).json()
    skill = next(s["skill"] for s in st["skills"] if not s["at_potential"])
    assert client.post(f"/v1/players/{pid}/train", json={"skill": skill},
                       headers=auth(t, uuid.uuid4().hex)).status_code == 200
    assert client.get("/v1/club/tutorial", headers=auth(t)).status_code == 200
    assert client.get("/v1/club/profile", headers=auth(t)).status_code == 200
