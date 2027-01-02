"""JWT validation against trusted JWKS with issuer/audience/expiry checks. Never trusts claims
for roles; the account row is the server-owned source of truth."""
from dataclasses import dataclass
from typing import Annotated, Any, Protocol
from uuid import UUID

import jwt
from fastapi import Depends, Request
from sqlalchemy import Engine, Row, text

from app.core.errors import ApiError, Reason
from app.domains.accounts.guest_policy import POLICY

ALGS = ["RS256", "ES256"]


class KeyResolver(Protocol):
    def signing_key(self, token: str) -> Any: ...


class JwksResolver:
    def __init__(self, url: str) -> None:
        self._url = url
        self._client: jwt.PyJWKClient | None = None  # built lazily; empty URL fails closed (401)

    def signing_key(self, token: str) -> Any:
        if self._client is None:
            self._client = jwt.PyJWKClient(self._url, cache_keys=True, lifespan=600)
        return self._client.get_signing_key_from_jwt(token).key


@dataclass(frozen=True)
class Verifier:
    resolver: KeyResolver
    issuer: str
    audience: str

    def verify(self, token: str) -> dict[str, Any]:
        try:
            key = self.resolver.signing_key(token)
            claims: dict[str, Any] = jwt.decode(
                token, key, algorithms=ALGS, issuer=self.issuer, audience=self.audience,
                options={"require": ["exp", "iss", "aud", "sub"]},
            )
        except Exception as exc:
            raise ApiError(401, Reason.UNAUTHENTICATED, "Invalid or expired token.") from exc
        return claims


@dataclass(frozen=True)
class Principal:
    account_id: UUID
    auth_subject: str
    status: str
    is_guest: bool = False


# One statement. The insert only happens on first sight (ON CONFLICT DO NOTHING neither locks nor rewrites the
# existing row), and the union reads the existing row otherwise. The statement snapshot cannot see a row that a
# concurrent first-sight request committed after it began; that rare case returns no row and the statement is
# simply run again, when the row is visible.
# Activity (guest-release-v1): `seen` writes last_seen_at on the database clock, at most once per account every
# few minutes, so most requests still write nothing. It also writes at once when guest status is first learned
# or ends (an email was linked); is_guest can only go from true/null to false, never back. A guest who comes back
# after the warning threshold gets guest_notice_at, which /v1/me turns into the release-date warning.
_RESOLVE = text(
    "with ins as (insert into accounts (auth_subject, status, is_guest, last_seen_at) "
    "values (:s, 'onboarding', :g, now()) on conflict (auth_subject) do nothing returning id, status), "
    "seen as (update accounts set last_seen_at = now(), is_guest = (coalesce(is_guest, true) and :g), "
    "guest_notice_at = case when coalesce(is_guest, true) and :g and last_seen_at is not null "
    "and last_seen_at <= now() - make_interval(days => :warn) then now() else guest_notice_at end "
    "where auth_subject = :s and not exists (select 1 from ins) and (last_seen_at is null "
    "or last_seen_at < now() - make_interval(mins => :every) or is_guest is null or (is_guest and not :g)) "
    "returning id) "
    "select id, status from ins union all "
    "select id, status from accounts where auth_subject = :s and not exists (select 1 from ins)")


def resolve_account(engine: Engine, sub: str, is_guest: bool = False) -> Row[Any]:
    params = {"s": sub, "g": is_guest, "warn": POLICY.warn_after_days, "every": POLICY.seen_every_minutes}
    for _ in range(3):
        with engine.begin() as conn:
            row = conn.execute(_RESOLVE, params).one_or_none()
        if row is not None:
            return row
    raise ApiError(503, Reason.RETRYABLE, "Temporarily busy, retry.", retryable=True)


def _principal(request: Request, *, allow_deleting: bool) -> Principal:
    header = request.headers.get("authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise ApiError(401, Reason.UNAUTHENTICATED, "Missing bearer token.")
    claims = request.app.state.verifier.verify(token)
    sub = str(claims["sub"])
    # Supabase marks anonymous (guest) sessions with is_anonymous=true; only a literal true counts.
    guest = claims.get("is_anonymous") is True
    row = resolve_account(request.app.state.engine, sub, guest)
    blocked = ("suspended", "deleted") if allow_deleting else ("suspended", "deleting", "deleted")
    if row.status in blocked:
        raise ApiError(403, Reason.FORBIDDEN, "Account is not active.")
    return Principal(account_id=row.id, auth_subject=sub, status=row.status, is_guest=guest)


def current_principal(request: Request) -> Principal:
    return _principal(request, allow_deleting=False)


def deleting_principal(request: Request) -> Principal:
    """Only for the two routes that let a person see or undo a pending deletion."""
    return _principal(request, allow_deleting=True)


CurrentPrincipal = Annotated[Principal, Depends(current_principal)]
DeletingPrincipal = Annotated[Principal, Depends(deleting_principal)]
