import uuid
from datetime import UTC, datetime

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Consent, EmergencyOverride, Notification, User


class ConsentRepository:
    """Database access for consents and emergency overrides."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def patient_exists(self, patient_id: uuid.UUID) -> bool:
        uid = await self._db.scalar(
            select(User.id).where(User.id == patient_id, User.role == "patient")
        )
        return uid is not None

    async def create_consent(self, consent: Consent) -> Consent:
        self._db.add(consent)
        await self._db.commit()
        await self._db.refresh(consent)
        return consent

    async def get_consent(self, consent_id: uuid.UUID) -> Consent | None:
        return await self._db.scalar(select(Consent).where(Consent.id == consent_id))

    async def list_for_actor(self, user_id: uuid.UUID) -> list[Consent]:
        rows = (
            await self._db.scalars(
                select(Consent)
                .where(or_(Consent.patient_id == user_id, Consent.requester_id == user_id))
                .order_by(Consent.created_at.desc())
            )
        ).all()
        return list(rows)

    async def get_active_consent(
        self, patient_id: uuid.UUID, requester_id: uuid.UUID, now: datetime
    ) -> Consent | None:
        return await self._db.scalar(
            select(Consent)
            .where(
                Consent.patient_id == patient_id,
                Consent.requester_id == requester_id,
                Consent.status == "approved",
                Consent.valid_from <= now,
                Consent.valid_to > now,
            )
            .order_by(Consent.valid_to.desc())
            .limit(1)
        )

    async def get_active_override(
        self, patient_id: uuid.UUID, doctor_id: uuid.UUID, now: datetime
    ) -> EmergencyOverride | None:
        return await self._db.scalar(
            select(EmergencyOverride)
            .where(
                EmergencyOverride.patient_id == patient_id,
                EmergencyOverride.doctor_id == doctor_id,
                EmergencyOverride.valid_until > now,
            )
            .order_by(EmergencyOverride.valid_until.desc())
            .limit(1)
        )

    async def create_emergency_override(
        self, override: EmergencyOverride, notification: Notification
    ) -> EmergencyOverride:
        self._db.add(override)
        self._db.add(notification)
        await self._db.commit()
        await self._db.refresh(override)
        return override

    async def save(self) -> None:
        await self._db.commit()

    @staticmethod
    def ensure_utc(dt: datetime) -> datetime:
        return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt.astimezone(UTC)
