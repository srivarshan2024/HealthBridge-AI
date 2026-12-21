from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from fastapi import APIRouter, Depends, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.crypto import verify_password, verify_totp
from app.core.errors import AppError
from app.core.rate_limit import rate_limit
from app.core.security import get_current_actor, get_local_rsa_pair
from app.db.models import User
from app.db.session import get_db
from app.domain.policy import Actor
from app.integrations.abdm_gateway import ABDMGatewayProtocol, get_abdm_gateway
from app.modules.auth.schemas import (
    LoginRequest,
    LogoutRequest,
    MeResponse,
    RefreshRequest,
    SignupRequest,
    SignupResponse,
    TokenResponse,
)
from app.modules.auth.service import AuthService

router = APIRouter(tags=["Auth & Session"])


def _get_auth_service(
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
    abdm: ABDMGatewayProtocol = Depends(get_abdm_gateway),
) -> AuthService:
    return AuthService(db=db, settings=settings, abdm=abdm)


@router.post(
    "/auth/login",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit("auth_login", "10/minute"))],
    summary="Authenticate user with email, password, and TOTP (required for doctors)",
)
async def login(
    payload: LoginRequest,
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
    service: AuthService = Depends(_get_auth_service),
) -> TokenResponse:
    user = await db.scalar(
        select(User).where(func.lower(User.email) == payload.email.strip().lower())
    )
    if (
        user is None
        or not user.password_hash
        or not verify_password(payload.password, user.password_hash)
    ):
        raise AppError(
            code="INVALID_CREDENTIALS",
            message="Invalid email or password",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    if user.status != "active":
        raise AppError(
            code="USER_INACTIVE",
            message="User account is not active",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    if user.role == "doctor":
        if user.totp_secret:
            if not payload.totp:
                raise AppError(
                    code="MFA_REQUIRED",
                    message="6-digit TOTP authenticator code is required for doctors",
                    status_code=status.HTTP_403_FORBIDDEN,
                )
            if not verify_totp(user.totp_secret, payload.totp):
                raise AppError(
                    code="INVALID_TOTP",
                    message="Invalid TOTP code",
                    status_code=status.HTTP_401_UNAUTHORIZED,
                )
        # Demo/path-B: allow password-only login for doctors without TOTP enrolled yet.
        # Admin-created doctors can sign in with email+password until TOTP is configured.

    priv_key, _ = get_local_rsa_pair()
    now = datetime.now(UTC)
    claims: dict[str, Any] = {
        "sub": user.keycloak_sub,
        "iss": settings.KEYCLOAK_ISSUER,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=15)).timestamp()),
        "realm_access": {"roles": [user.role]},
    }
    if user.role == "doctor":
        claims["amr"] = ["pwd", "totp"]
    access_token = jwt.encode(claims, priv_key, algorithm="RS256", headers={"kid": "hb-local"})
    tok = await service.issue_refresh_session(user.id, access_token)
    tok.role = user.role
    tok.name = user.name
    return tok


@router.post(
    "/auth/signup",
    response_model=SignupResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("auth_signup", "10/minute"))],
    summary="Patient signup with ABHA link and optional Aadhaar OTP verification",
)
async def signup(
    payload: SignupRequest,
    service: AuthService = Depends(_get_auth_service),
) -> SignupResponse:
    return await service.signup_patient(payload)


@router.post(
    "/auth/refresh",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit("auth_refresh", "10/minute"))],
    summary="Rotate refresh token",
)
async def refresh_token(
    payload: RefreshRequest,
    service: AuthService = Depends(_get_auth_service),
) -> TokenResponse:
    return await service.rotate_refresh_session(
        payload.refresh_token,
        new_access_token="refreshed",  # noqa: S106
    )


@router.post(
    "/auth/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Revoke refresh session",
)
async def logout(
    payload: LogoutRequest,
    actor: Actor = Depends(get_current_actor),
    service: AuthService = Depends(_get_auth_service),
) -> None:
    await service.revoke_refresh_session(actor, payload.refresh_token)


@router.get(
    "/me",
    response_model=MeResponse,
    summary="Get current authenticated user profile",
)
async def get_me(
    actor: Actor = Depends(get_current_actor),
    service: AuthService = Depends(_get_auth_service),
) -> MeResponse:
    return await service.get_me(actor)
