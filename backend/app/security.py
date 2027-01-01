"""JWT validation against trusted JWKS with issuer/audience/expiry checks. Never trusts claims
for roles; the account row is the server-owned source of truth."""
from dataclasses import dataclass
from typing import Annotated, Any, Protocol
from uuid import UUID

import jwt
from fastapi import Depends, Request
from sqlalchemy import text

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


def _principal(request: Request, *, allow_deleting: bool) -> Principal:
    header = request.headers.get("authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise ApiError(401, Reason.UNAUTHENTICATED, "Missing bearer token.")
    claims = request.app.state.verifier.verify(token)
    sub = str(claims["sub"])
    engine = request.app.state.engine
    with engine.begin() as conn:
        row = conn.execute(
            text("insert into accounts (auth_subject, status) values (:s,'onboarding') "
                 "on conflict (auth_subject) do update set auth_subject = excluded.auth_subject "
                 "returning id, status"), {"s": sub}).one()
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
