"""Content moderation (flag `moderation`, default off; policy mod-v1).

Players can report a club or a league for an offensive name. Moderators (a staff role, second sign-in step
required) can rename a club or league to a neutral name, take a league out of public listings, and suspend an
account that has had repeated strikes. Every action is written to the append-only moderation_actions table and
to staff_audit, and the owner gets an inbox notice. A renamed club's owner may pick a new name once."""
import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.exc import DBAPIError

from app.core.errors import ApiError
from app.core.moderation import check_name
from tests.api.conftest import auth

MSG = "This club name is a slur, please take a look at it."


def _club(client: TestClient, tok: str, name: str | None = None) -> str:
    r = client.post("/v1/clubs", json={"name": name or f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(tok, f"club-{uuid.uuid4().hex[:12]}"))
    assert r.status_code == 201, r.text
    return str(r.json()["id"])


def _account(client: TestClient, tok: str) -> str:
    r = client.get("/v1/me", headers=auth(tok))
    assert r.status_code == 200, r.text
    return str(r.json()["account_id"])


def _league(client: TestClient, tok: str, vis: str = "public") -> dict[str, Any]:
    body = {"name": f"League {uuid.uuid4().int % 10**12:012d}", "visibility": vis, "capacity": 4,
            "timezone": "Asia/Kolkata", "start_minute": 1200}
    r = client.post("/v1/leagues", json=body, headers=auth(tok, uuid.uuid4().hex))
    assert r.status_code == 201, r.text
    return dict(r.json())


def _flags(engine: Engine, *, console: bool = True, moderation: bool = True) -> None:
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=:f where name='staff_console'"), {"f": console})
        c.execute(text("update feature_flags set enabled=:f where name='moderation'"), {"f": moderation})


def _moderator(client: TestClient, engine: Engine, token, role: str = "moderator") -> str:  # type: ignore[no-untyped-def]
    tok = token(uuid.uuid4().hex, aal="aal2")
    acc = _account(client, tok)
    with engine.begin() as c:
        c.execute(text("insert into staff_members (account_id, role) values (:a, :r)"), {"a": acc, "r": role})
    return str(tok)


def _act(client: TestClient, tok: str, path: str, body: dict[str, Any] | None = None, key: str | None = None) -> Any:
    return client.post(f"/staff/v1/moderation/{path}", json=body or {"reason": "Offensive name, report"},
                       headers=auth(tok, key or uuid.uuid4().hex))


@pytest.fixture(autouse=True)
def _reset_flags(engine: Engine):  # type: ignore[no-untyped-def]
    yield
    _flags(engine, console=False, moderation=False)


# ---- the name filter ---------------------------------------------------------------------------------------

@pytest.mark.parametrize("bad", ["Fuuuuck XI", "Sh1t Kings", "sh!!!tt Strikers", "B.i.t.c.h Royals", "Nazi Riders",
                                 "Behenchod XI", "Dick Royals", "T1ts XI"])
def test_filter_catches_stretched_and_disguised_words(bad: str) -> None:
    with pytest.raises(ApiError):
        check_name(bad, "name")


@pytest.mark.parametrize("ok", ["Dickens Royals", "Peacocks XI", "Kolkata Knights", "Nigel United", "Passion Hitters",
                                "Classic Hitters", "Bass Kings", "Assam Tigers",
                                # digits alone are not a word: "7175" must not read as a short blocked word
                                "Club 671759660235", "Club 717584443093", "Kings 7175"])
def test_filter_leaves_ordinary_names_alone(ok: str) -> None:
    check_name(ok, "name")


def test_league_names_use_the_same_filter(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    tok = token()
    _club(client, tok)
    body = {"name": "Fuuuck League", "visibility": "public", "capacity": 4, "timezone": "Asia/Kolkata",
            "start_minute": 1200}
    r = client.post("/v1/leagues", json=body, headers=auth(tok, uuid.uuid4().hex))
    assert r.status_code == 422, r.text


# ---- reports -----------------------------------------------------------------------------------------------

def test_players_can_report_a_public_league_but_not_a_hidden_private_one(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    owner, reporter = token(), token()
    _club(client, owner)
    _club(client, reporter)
    pub, priv = _league(client, owner), _league(client, owner, "private")
    r = client.post("/v1/support/reports", json={"category": "offensive_name", "message": MSG,
                                                  "subject_league_id": pub["league_id"]},
                    headers=auth(reporter, uuid.uuid4().hex))
    assert r.status_code == 201, r.text
    assert r.json()["subject_league_id"] == pub["league_id"]
    assert r.json()["category"] == "offensive_name"
    r = client.post("/v1/support/reports", json={"category": "offensive_name", "message": MSG,
                                                  "subject_league_id": priv["league_id"]},
                    headers=auth(reporter, uuid.uuid4().hex))
    assert r.status_code == 422, r.text  # same answer as a league that does not exist
    r = client.post("/v1/support/reports", json={"category": "offensive_name", "message": MSG,
                                                  "subject_league_id": str(uuid.uuid4())},
                    headers=auth(reporter, uuid.uuid4().hex))
    assert r.status_code == 422, r.text


def test_staff_report_list_names_the_subject(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    owner, reporter = token(), token()
    subject = _club(client, owner)
    _club(client, reporter)
    lg = _league(client, owner)
    for body in ({"subject_club_id": subject}, {"subject_league_id": lg["league_id"]}):
        r = client.post("/v1/support/reports", json={"category": "offensive_name", "message": MSG, **body},
                        headers=auth(reporter, uuid.uuid4().hex))
        assert r.status_code == 201, r.text
    _flags(engine)
    mod = _moderator(client, engine, token)
    items = client.get("/staff/v1/support/reports", headers=auth(mod)).json()["items"]
    club_row = next(i for i in items if i["subject_club_id"] == subject)
    league_row = next(i for i in items if i["subject_league_id"] == lg["league_id"])
    assert club_row["subject_club_name"] and club_row["subject_account_id"]
    assert league_row["subject_league_name"] == lg["league_name"]


# ---- access --------------------------------------------------------------------------------------------------

def test_moderation_needs_flag_role_and_second_step(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    owner = token()
    club = _club(client, owner)
    viewer = _moderator(client, engine, token, role="viewer")
    _flags(engine, moderation=False)
    mod = _moderator(client, engine, token)
    assert _act(client, mod, f"clubs/{club}/rename").status_code == 404  # flag off: console looks absent
    _flags(engine)
    assert _act(client, viewer, f"clubs/{club}/rename").status_code == 403
    plain = token(uuid.uuid4().hex)
    assert _act(client, plain, f"clubs/{club}/rename").status_code == 404  # not staff
    r = client.post(f"/staff/v1/moderation/clubs/{club}/rename", json={"reason": "Offensive name"},
                    headers=auth(mod))
    assert r.status_code == 422  # Idempotency-Key required
    assert _act(client, mod, f"clubs/{club}/rename", {"reason": "no"}).status_code == 422  # reason too short


def test_search_finds_clubs_and_leagues_with_strikes(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    owner = token()
    tag = f"Zq{uuid.uuid4().int % 10**8:08d}"
    club = _club(client, owner, f"{tag} Royals")
    _flags(engine)
    mod = _moderator(client, engine, token)
    r = client.get("/staff/v1/moderation/clubs", params={"q": tag}, headers=auth(mod))
    assert r.status_code == 200, r.text
    [hit] = r.json()["items"]
    assert hit["id"] == club and hit["strikes"] == 0 and hit["account_status"] == "active"
    assert "email" not in hit
    lg = _league(client, owner)
    r = client.get("/staff/v1/moderation/leagues", params={"q": lg["league_name"]}, headers=auth(mod))
    assert [x["id"] for x in r.json()["items"]] == [lg["league_id"]]


# ---- actions -------------------------------------------------------------------------------------------------

def test_club_rename_is_neutral_audited_notified_and_the_owner_may_rename_once(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    owner = token()
    club = _club(client, owner)
    _flags(engine)
    mod = _moderator(client, engine, token)
    key = uuid.uuid4().hex
    r = _act(client, mod, f"clubs/{club}/rename", key=key)
    assert r.status_code == 200, r.text
    assert r.json()["new_value"].startswith("Club ")
    again = _act(client, mod, f"clubs/{club}/rename", key=key)  # a retried click does not add a second strike
    assert again.json()["id"] == r.json()["id"]
    me = client.get("/v1/me", headers=auth(owner)).json()
    assert me["club"]["name"] == r.json()["new_value"] and me["club"]["rename_allowed"] is True
    with engine.begin() as c:
        strikes = c.execute(text("select count(*) from moderation_actions where club_id=:c and strike"),
                            {"c": club}).scalar_one()
        audit = c.execute(text("select count(*) from staff_audit where action like 'moderation club_rename%'")
                          ).scalar_one()
    assert strikes == 1 and audit >= 1
    inbox = client.get("/v1/inbox", headers=auth(owner)).json()["items"]
    assert any(i["kind"] == "moderation.club_renamed" for i in inbox)
    # the owner chooses a new name once; the filter and uniqueness rules still apply
    r = client.post("/v1/clubs/me/name", json={"name": "Fuuuck Kings"}, headers=auth(owner, uuid.uuid4().hex))
    assert r.status_code == 422
    new = f"Fair Play {uuid.uuid4().int % 10**6:06d}"
    r = client.post("/v1/clubs/me/name", json={"name": new}, headers=auth(owner, uuid.uuid4().hex))
    assert r.status_code == 200, r.text
    assert r.json()["name"] == new and r.json()["rename_allowed"] is False
    r = client.post("/v1/clubs/me/name", json={"name": new + "x"}, headers=auth(owner, uuid.uuid4().hex))
    assert r.status_code == 409


def test_owner_cannot_rename_without_a_moderator_rename(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    tok = token()
    _club(client, tok)
    r = client.post("/v1/clubs/me/name", json={"name": "Brand New Name"}, headers=auth(tok, uuid.uuid4().hex))
    assert r.status_code == 409


def test_league_rename_and_unlist(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    owner = token()
    _club(client, owner)
    lg = _league(client, owner)
    _flags(engine)
    mod = _moderator(client, engine, token)
    r = _act(client, mod, f"leagues/{lg['league_id']}/rename")
    assert r.status_code == 200, r.text
    assert r.json()["new_value"].startswith("League ") and r.json()["strike"] is True
    r = _act(client, mod, f"leagues/{lg['league_id']}/unlist")
    assert r.status_code == 200, r.text
    with engine.begin() as c:
        vis = c.execute(text("select visibility from leagues where id=:l"), {"l": lg["league_id"]}).scalar_one()
    assert vis == "private"
    kinds = {i["kind"] for i in client.get("/v1/inbox", headers=auth(owner)).json()["items"]}
    assert {"moderation.league_renamed", "moderation.league_unlisted"} <= kinds


def test_suspension_needs_repeated_strikes_or_a_severe_reason(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    from app.domains.moderation.policy import MODERATION_POLICY
    owner = token()
    club = _club(client, owner)
    acc = _account(client, owner)
    _flags(engine)
    mod = _moderator(client, engine, token)
    r = _act(client, mod, f"accounts/{acc}/suspend")
    assert r.status_code == 409, r.text  # no strikes yet
    for _ in range(MODERATION_POLICY.suspend_after_strikes):
        assert _act(client, mod, f"clubs/{club}/rename").status_code == 200
    r = _act(client, mod, f"accounts/{acc}/suspend")
    assert r.status_code == 200, r.text
    assert client.get("/v1/me", headers=auth(owner)).status_code == 403
    assert client.get(f"/v1/clubs/{club}/public", headers=auth(token())).status_code == 404
    assert _act(client, mod, f"accounts/{acc}/suspend").status_code == 409  # already suspended
    r = _act(client, mod, f"accounts/{acc}/unsuspend")
    assert r.status_code == 200, r.text
    assert client.get("/v1/me", headers=auth(owner)).json()["status"] == "active"


def test_severe_suspension_and_its_limits(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    owner = token()
    _club(client, owner)
    acc = _account(client, owner)
    _flags(engine)
    mod = _moderator(client, engine, token)
    assert _act(client, mod, f"accounts/{acc}/suspend", {"reason": "Threats in a report", "severe": True}
                ).status_code == 200
    # staff accounts and the moderator's own account are out of reach
    other_mod = _moderator(client, engine, token)
    other_acc = _account(client, other_mod)
    assert _act(client, mod, f"accounts/{other_acc}/suspend", {"reason": "Testing limits", "severe": True}
                ).status_code == 409
    own = _account(client, mod)
    assert _act(client, mod, f"accounts/{own}/suspend", {"reason": "Testing limits", "severe": True}
                ).status_code == 409


def test_moderation_actions_are_append_only(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    owner = token()
    club = _club(client, owner)
    _flags(engine)
    mod = _moderator(client, engine, token)
    assert _act(client, mod, f"clubs/{club}/rename").status_code == 200
    with pytest.raises(DBAPIError), engine.begin() as c:
        c.execute(text("update moderation_actions set reason='changed' where club_id=:c"), {"c": club})
    with pytest.raises(DBAPIError), engine.begin() as c:
        c.execute(text("delete from moderation_actions where club_id=:c"), {"c": club})
