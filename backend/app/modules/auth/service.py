import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.crypto import hash_abha, hash_password, mask_abha
from app.core.errors import AppError
from app.db.models import Patient, RefreshSession, User
from app.domain.policy import Actor, Role
from app.integrations.abdm_gateway import ABDMGatewayProtocol
from app.modules.auth.schemas import (
    MeResponse,
    SignupRequest,
    SignupResponse,
    TokenResponse,
)


def _hash_refresh_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class AuthService:
    """Authentication, ABHA signup, and session lifecycle service."""

    def __init__(
        self,
        db: AsyncSession,
        settings: Settings,
        abdm: ABDMGatewayProtocol,
    ) -> None:
        self._db = db
        self._settings = settings
        self._abdm = abdm

    async def signup_patient(self, payload: SignupRequest) -> SignupResponse:
        abdm_res = await self._abdm.verify_abha(payload.abha_number)
        if not abdm_res.valid:
            raise AppError(
                code="INVALID_ABHA",
                message="ABHA number failed verification",
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            )

        aadhaar_verified = False
        if payload.aadhaar_last4 and payload.aadhaar_otp:
            aadhaar_res = await self._abdm.verify_aadhaar_otp(
                payload.aadhaar_last4, payload.aadhaar_otp
            )
            if not aadhaar_res.verified:
                raise AppError(
                    code="INVALID_AADHAAR_OTP",
                    message="Aadhaar OTP verification failed",
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                )
            aadhaar_verified = True

        pepper = self._settings.ABHA_PEPPER or "demo-pepper-for-seed"
        abha_hash = hash_abha(payload.abha_number, pepper)
        existing = await self._db.scalar(select(User).where(User.abha_number_hash == abha_hash))
        if existing is not None:
            raise AppError(
                code="ABHA_ALREADY_REGISTERED",
                message="An account with this ABHA number already exists",
                status_code=status.HTTP_409_CONFLICT,
            )

        user_id = uuid.uuid4()
        masked = mask_abha(payload.abha_number)
        user = User(
            id=user_id,
            role=Role.PATIENT.value,
            name=payload.name,
            email=payload.email.strip().lower() if payload.email else None,
            password_hash=hash_password(payload.password) if payload.password else None,
            phone=payload.phone,
            abha_number_hash=abha_hash,
            abha_masked=masked,
            keycloak_sub=f"sub-patient-{user_id}",
            aadhaar_verified=aadhaar_verified,
            status="active",
        )
        patient = Patient(
            user_id=user_id,
            date_of_birth=payload.date_of_birth,
            blood_group=payload.blood_group,
            conditions=[],
            allergies=[],
        )
        self._db.add(user)
        self._db.add(patient)
        await self._db.commit()

        return SignupResponse(
            user_id=user_id,
            role=Role.PATIENT.value,
            abha_masked=masked,
            aadhaar_verified=aadhaar_verified,
        )

    async def issue_refresh_session(self, user_id: uuid.UUID, access_token: str) -> TokenResponse:
        raw_refresh = secrets.token_urlsafe(32)
        session_row = RefreshSession(
            user_id=user_id,
            token_hash=_hash_refresh_token(raw_refresh),
            expires_at=datetime.now(UTC) + timedelta(days=7),
        )
        self._db.add(session_row)
        await self._db.commit()
        return TokenResponse(
            access_token=access_token,
            refresh_token=raw_refresh,
            expires_in=900,
        )

    async def rotate_refresh_session(
        self, refresh_token: str, new_access_token: str
    ) -> TokenResponse:
        token_hash = _hash_refresh_token(refresh_token)
        row = await self._db.scalar(
            select(RefreshSession).where(RefreshSession.token_hash == token_hash)
        )
        now = datetime.now(UTC)
        if row is None or row.revoked_at is not None:
            raise AppError(
                code="INVALID_REFRESH_TOKEN",
                message="Refresh token is invalid or revoked",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )
        expires = row.expires_at
        if expires.tzinfo is None:
            expires = expires.replace(tzinfo=UTC)
        if expires <= now:
            raise AppError(
                code="REFRESH_TOKEN_EXPIRED",
                message="Refresh token has expired",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )

        row.revoked_at = now
        new_raw = secrets.token_urlsafe(32)
        self._db.add(
            RefreshSession(
                user_id=row.user_id,
                token_hash=_hash_refresh_token(new_raw),
                expires_at=now + timedelta(days=7),
            )
        )
        await self._db.commit()
        return TokenResponse(
            access_token=new_access_token,
            refresh_token=new_raw,
            expires_in=900,
        )

    async def revoke_refresh_session(self, actor: Actor, refresh_token: str) -> None:
        token_hash = _hash_refresh_token(refresh_token)
        row = await self._db.scalar(
            select(RefreshSession).where(
                RefreshSession.token_hash == token_hash,
                RefreshSession.user_id == actor.user_id,
            )
        )
        if row is not None and row.revoked_at is None:
            row.revoked_at = datetime.now(UTC)
            await self._db.commit()

    async def get_me(self, actor: Actor) -> MeResponse:
        user = await self._db.scalar(select(User).where(User.id == actor.user_id))
        if user is None:
            raise AppError(
                code="USER_NOT_FOUND",
                message="User not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        return MeResponse(
            user_id=actor.user_id,
            role=actor.role.value,
            name=user.name,
            abha_masked=user.abha_masked,
            aadhaar_verified=user.aadhaar_verified,
            mfa_verified=actor.mfa_verified,
            is_verified_doctor=actor.is_verified_doctor,
            pharmacy_id=actor.pharmacy_id,
            status=actor.status,
        )
