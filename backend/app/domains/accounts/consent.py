"""Privacy and consent (policy consent-v1).

- Legal acceptance: the player accepts the current Terms of Play and Privacy Notice (LEGAL_VERSION). A new version
  means a new id; the app then asks again. The version string must match apps/boundary/src/legal/content.ts.
- Adult confirmation: a one-time "I am 18 or older" self declaration. Players who have not confirmed it are treated
  as under 18: no personalised ads and no rewarded videos (ads integrity rule `adult_only`).
- Personalised ads: off by default, only an adult can turn it on, and it can be turned off at any time.
Every choice is written to consent_events (append-only), so we can show what was agreed and when."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason

LEGAL_VERSION = "legal-2027-01-02"
ADS_CONSENT_VERSION = "ads-consent-v1"
ADULT_POLICY = "adult-18-v1"


def _event(c: Connection, account_id: UUID, kind: str, version: str) -> None:
    c.execute(text("insert into consent_events (account_id, kind, version) values (:a, :k, :v)"),
              {"a": account_id, "k": kind, "v": version})


def state(c: Connection, account_id: UUID) -> dict[str, Any]:
    r = c.execute(text("select policy_version, policy_accepted_at, adult_confirmed_at, personalized_ads "
                       "from accounts where id=:a"), {"a": account_id}).one()
    return {"legal_version": LEGAL_VERSION, "accepted_version": r.policy_version,
            "accepted_at": r.policy_accepted_at, "legal_accepted": r.policy_version == LEGAL_VERSION,
            "adult_confirmed": r.adult_confirmed_at is not None, "adult_confirmed_at": r.adult_confirmed_at,
            "personalized_ads": bool(r.personalized_ads)}


def legal_accepted(c: Connection, account_id: UUID) -> bool:
    v = c.execute(text("select policy_version from accounts where id=:a"), {"a": account_id}).scalar_one()
    return bool(v == LEGAL_VERSION)


def accept_legal(c: Connection, account_id: UUID, version: str) -> dict[str, Any]:
    """Record acceptance of the current version (database clock). Accepting the same version again changes nothing.
    An older or unknown version is refused, so a stale page cannot accept text the player never saw."""
    if version != LEGAL_VERSION:
        raise ApiError(409, Reason.STALE_VERSION, "These terms have been updated. Reload and read the new version.",
                       details={"legal_version": LEGAL_VERSION})
    changed = c.execute(text("update accounts set policy_version=:v, policy_accepted_at=now(), version=version+1, "
                             "updated_at=now() where id=:a and policy_version is distinct from :v"),
                        {"a": account_id, "v": version}).rowcount
    if changed:
        _event(c, account_id, "legal_accepted", version)
    return state(c, account_id)


def confirm_adult(c: Connection, account_id: UUID) -> dict[str, Any]:
    changed = c.execute(text("update accounts set adult_confirmed_at=now(), version=version+1, updated_at=now() "
                             "where id=:a and adult_confirmed_at is null"), {"a": account_id}).rowcount
    if changed:
        _event(c, account_id, "adult_confirmed", ADULT_POLICY)
    return state(c, account_id)


def set_personalized_ads(c: Connection, account_id: UUID, on: bool) -> dict[str, Any]:
    adult = c.execute(text("select adult_confirmed_at is not null from accounts where id=:a"),
                      {"a": account_id}).scalar_one()
    if on and not adult:
        raise ApiError(403, Reason.FORBIDDEN, "Personalised ads are only for players aged 18 or over.")
    changed = c.execute(text("update accounts set personalized_ads=:on, version=version+1, updated_at=now() "
                             "where id=:a and personalized_ads is distinct from :on"),
                        {"a": account_id, "on": on}).rowcount
    if changed:
        _event(c, account_id, "personalized_ads_on" if on else "personalized_ads_off", ADS_CONSENT_VERSION)
    return state(c, account_id)


def ads_personalized(c: Connection, account_id: UUID) -> bool:
    """What the ad provider may be asked for: personalised only for a confirmed adult who opted in."""
    return bool(c.execute(text("select personalized_ads and adult_confirmed_at is not null from accounts "
                               "where id=:a"), {"a": account_id}).scalar_one())


def history(c: Connection, account_id: UUID) -> list[dict[str, Any]]:
    return [dict(r._mapping) for r in c.execute(text(
        "select kind, version, at from consent_events where account_id=:a order by at, id"), {"a": account_id})]
