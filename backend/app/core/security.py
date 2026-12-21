import uuid
from collections.abc import Callable, Coroutine
from functools import lru_cache
from typing import Any

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.logging import user_id_ctx
from app.db.models import Doctor, User
from app.db.session import get_db
from app.domain.policy import Actor, Role

bearer_scheme = HTTPBearer(auto_error=False)

_VALID_MFA_AMR = {"otp", "totp", "mfa"}
_VALID_MFA_ACR = {"2", "urn:keycloak:acr:2fa", "mfa"}


@lru_cache
def get_local_rsa_pair() -> tuple[Any, Any]:
    """RS256 keypair for local OIDC token signing when Keycloak is not active."""
    priv = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    return priv, priv.public_key()


class TokenVerifier:
    """Verifies Keycloak OIDC JWTs against JWKS (or local/test keys)."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._jwk_client: PyJWKClient | None = None
        self._override_public_key: Any = None

    def set_override_public_key(self, public_key: Any) -> None:
        """Test hook for verifying tokens signed with an ephemeral RSA key."""
        self._override_public_key = public_key

    def decode(self, token: str) -> dict[str, Any]:
        try:
            header = jwt.get_unverified_header(token)
            if self._override_public_key is not None:
                key = self._override_public_key
            elif header.get("kid") == "hb-local":
                _, key = get_local_rsa_pair()
            else:
                if self._jwk_client is None:
                    self._jwk_client = PyJWKClient(self._settings.KEYCLOAK_JWKS_URL)
                key = self._jwk_client.get_signing_key_from_jwt(token).key

            payload: dict[str, Any] = jwt.decode(
                token,
                key=key,
                algorithms=["RS256", "ES256"],
                issuer=self._settings.KEYCLOAK_ISSUER,
                options={"verify_aud": False},
            )
            return payload
        except jwt.ExpiredSignatureError as exc:
            raise AppError(
                code="TOKEN_EXPIRED",
                message="Access token has expired",
                status_code=status.HTTP_401_UNAUTHORIZED,
            ) from exc
        except jwt.PyJWTError as exc:
            raise AppError(
                code="INVALID_TOKEN",
                message="Invalid access token",
                status_code=status.HTTP_401_UNAUTHORIZED,
            ) from exc


_verifier_singleton: TokenVerifier | None = None


def get_token_verifier(settings: Settings = Depends(get_settings)) -> TokenVerifier:
    global _verifier_singleton
    if _verifier_singleton is None:
        _verifier_singleton = TokenVerifier(settings)
    return _verifier_singleton


def _extract_role(claims: dict[str, Any]) -> Role:
    realm_roles = claims.get("realm_access", {}).get("roles", [])
    for candidate in (Role.ADMIN, Role.DOCTOR, Role.PHARMACIST, Role.PATIENT):
        if candidate.value in realm_roles:
            return candidate
    raise AppError(
        code="ROLE_REQUIRED",
        message="Token does not contain a recognized HealthBridge role",
        status_code=status.HTTP_403_FORBIDDEN,
    )


def _has_mfa_claim(claims: dict[str, Any]) -> bool:
    acr = str(claims.get("acr", "")).lower()
    if acr in _VALID_MFA_ACR:
        return True
    amr = claims.get("amr", [])
    if isinstance(amr, list):
        return any(str(item).lower() in _VALID_MFA_AMR for item in amr)
    return False


async def get_current_actor(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    verifier: TokenVerifier = Depends(get_token_verifier),
    db: AsyncSession = Depends(get_db),
) -> Actor:
    """Authenticate the caller via Keycloak JWT and resolve their Actor context."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token",
        )

    claims = verifier.decode(credentials.credentials)
    sub = claims.get("sub")
    if not sub:
        raise AppError(
            code="INVALID_TOKEN",
            message="Token missing subject claim",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    role = _extract_role(claims)
    mfa_verified = _has_mfa_claim(claims)

    user = await db.scalar(select(User).where(User.keycloak_sub == str(sub)))
    if user is None:
        raise AppError(
            code="USER_NOT_FOUND",
            message="Authenticated user is not registered",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    if user.status != "active":
        raise AppError(
            code="USER_INACTIVE",
            message="User account is not active",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    if role == Role.DOCTOR and not mfa_verified:
        raise AppError(
            code="MFA_REQUIRED",
            message="Doctors must authenticate with TOTP MFA",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    is_verified_doctor = False
    if role == Role.DOCTOR:
        doc = await db.scalar(select(Doctor).where(Doctor.user_id == user.id))
        is_verified_doctor = doc is not None and doc.verified_at is not None

    user_id_ctx.set(str(user.id))

    return Actor(
        user_id=uuid.UUID(str(user.id)),
        role=Role(user.role),
        keycloak_sub=user.keycloak_sub,
        mfa_verified=mfa_verified,
        is_verified_doctor=is_verified_doctor,
        pharmacy_id=uuid.UUID(str(user.pharmacy_id)) if user.pharmacy_id else None,
        status=user.status,
    )


def require_roles(
    *allowed_roles: Role,
) -> Callable[..., Coroutine[Any, Any, Actor]]:
    """FastAPI dependency enforcing that the authenticated actor holds one of `allowed_roles`."""

    async def _dependency(actor: Actor = Depends(get_current_actor)) -> Actor:
        if allowed_roles and actor.role not in allowed_roles:
            raise AppError(
                code="FORBIDDEN",
                message="Insufficient role permissions",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        return actor

    return _dependency
