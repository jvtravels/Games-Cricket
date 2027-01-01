import uuid

from fastapi.testclient import TestClient

from tests.api.conftest import auth


def _mk(client: TestClient, token, **claims):  # type: ignore[no-untyped-def]
    t = token(**claims)
    r = client.post("/v1/clubs", json={"name": f"Ident {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(t, "club-key-0001"))
    assert r.status_code == 201, r.text
    return t


def _set(client: TestClient, t: str, **body):  # type: ignore[no-untyped-def]
    return client.put("/v1/club/identity", json=body, headers=auth(t, uuid.uuid4().hex))


def test_new_club_has_defaults_and_the_option_lists(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = _mk(client, token)
    r = client.get("/v1/club/identity", headers=auth(t))
    assert r.status_code == 200
    j = r.json()
    assert j["crest"] in j["options"]["crests"] and j["kit_pattern"] in j["options"]["patterns"]
    assert j["kit_primary"] in j["options"]["colors"] and j["avatar"] in j["options"]["avatars"]
    assert j["kit_primary"] != j["kit_secondary"]


def test_change_identity_and_read_it_back(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = _mk(client, token)
    opts = client.get("/v1/club/identity", headers=auth(t)).json()["options"]
    r = _set(client, t, crest=opts["crests"][3], kit_primary=opts["colors"][2], kit_secondary=opts["colors"][5],
             kit_pattern=opts["patterns"][2], avatar=opts["avatars"][4])
    assert r.status_code == 200, r.text
    j = client.get("/v1/club/identity", headers=auth(t)).json()
    assert (j["crest"], j["kit_primary"], j["kit_secondary"], j["kit_pattern"], j["avatar"]) == (
        opts["crests"][3], opts["colors"][2], opts["colors"][5], opts["patterns"][2], opts["avatars"][4])


def test_partial_update_keeps_the_rest(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = _mk(client, token)
    before = client.get("/v1/club/identity", headers=auth(t)).json()
    opts = before["options"]
    new_crest = next(c for c in opts["crests"] if c != before["crest"])
    assert _set(client, t, crest=new_crest).status_code == 200
    after = client.get("/v1/club/identity", headers=auth(t)).json()
    assert after["crest"] == new_crest and after["kit_primary"] == before["kit_primary"]


def test_rejects_unknown_values_and_same_colours(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = _mk(client, token)
    opts = client.get("/v1/club/identity", headers=auth(t)).json()["options"]
    assert _set(client, t, crest="<script>").status_code == 422
    assert _set(client, t, kit_primary="#ff00ff").status_code == 422
    assert _set(client, t, avatar="real-player-photo").status_code == 422
    r = _set(client, t, kit_primary=opts["colors"][0], kit_secondary=opts["colors"][0])
    assert r.status_code == 422
    assert _set(client, t).status_code == 422  # nothing to change


def test_changing_one_colour_cannot_collide_with_the_other(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = _mk(client, token)
    j = client.get("/v1/club/identity", headers=auth(t)).json()
    r = _set(client, t, kit_primary=j["kit_secondary"])
    assert r.status_code == 422


def test_guests_may_customise(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = _mk(client, token, is_anonymous=True)
    opts = client.get("/v1/club/identity", headers=auth(t)).json()["options"]
    assert _set(client, t, crest=opts["crests"][1]).status_code == 200


def test_identity_is_per_club(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    a, b = _mk(client, token), _mk(client, token)
    opts = client.get("/v1/club/identity", headers=auth(a)).json()["options"]
    before = client.get("/v1/club/identity", headers=auth(b)).json()
    new = next(c for c in opts["crests"] if c != client.get("/v1/club/identity", headers=auth(a)).json()["crest"])
    _set(client, a, crest=new)
    assert client.get("/v1/club/identity", headers=auth(b)).json()["crest"] == before["crest"]
