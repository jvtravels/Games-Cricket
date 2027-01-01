"""JWT validation against trusted JWKS with issuer/audience/expiry checks. Never trusts claims
for roles; the account row is the server-owned source of truth."""
from dataclasses import dataclass
from typing import Annotated, Any, Protocol
from uuid import UUID

import jwt
from fastapi import Depends, Request
from sqlalchemy import Engine, Row, text

from app.core.errors import ApiError, Reason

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


# One statement, no write for a known account: the insert only happens on first sight (ON CONFLICT DO NOTHING
# neither locks nor rewrites the existing row), and the union reads the existing row otherwise. The statement
# snapshot cannot see a row that a concurrent first-sight request committed after it began; that rare case
# returns no row and the statement is simply run again, when the row is visible. The account table has no
# last-seen column today; recording activity (write at most every 10 minutes) needs a migration and is deferred.
_RESOLVE = text(
    "with ins as (insert into accounts (auth_subject, status) values (:s,'onboarding') "
    "on conflict (auth_subject) do nothing returning id, status) "
    "select id, status from ins union all "
    "select id, status from accounts where auth_subject = :s and not exists (select 1 from ins)")


def resolve_account(engine: Engine, sub: str) -> Row[Any]:
    for _ in range(3):
        with engine.begin() as conn:
            row = conn.execute(_RESOLVE, {"s": sub}).one_or_none()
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
    row = resolve_account(request.app.state.engine, sub)
    blocked = ("suspended", "deleted") if allow_deleting else ("suspended", "deleting", "deleted")
    if row.status in blocked:
        raise ApiError(403, Reason.FORBIDDEN, "Account is not active.")
    # Supabase marks anonymous (guest) sessions with is_anonymous=true; only a literal true counts.
    return Principal(account_id=row.id, auth_subject=sub, status=row.status,
                     is_guest=claims.get("is_anonymous") is True)


def current_principal(request: Request) -> Principal:
    return _principal(request, allow_deleting=False)


def deleting_principal(request: Request) -> Principal:
    """Only for the two routes that let a person see or undo a pending deletion."""
    return _principal(request, allow_deleting=True)


CurrentPrincipal = Annotated[Principal, Depends(current_principal)]
DeletingPrincipal = Annotated[Principal, Depends(deleting_principal)]
