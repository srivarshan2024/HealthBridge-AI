import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    Consent,
    DispenseLedger,
    Doctor,
    EmergencyOverride,
    Hospital,
    Notification,
    Pharmacy,
    Prescription,
    User,
)


class AdminRepository:
    """Database access for admin operations (no patient medical content)."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def list_unverified_doctors(self) -> list[tuple[User, Doctor]]:
        stmt = (
            select(User, Doctor)
            .join(Doctor, Doctor.user_id == User.id)
            .where(Doctor.verified_at.is_(None))
            .order_by(Doctor.created_at.asc())
        )
        rows = (await self._db.execute(stmt)).all()
        return [(r[0], r[1]) for r in rows]

    async def list_users(self, limit: int = 200) -> list[User]:
        rows = (
            await self._db.scalars(select(User).order_by(User.created_at.desc()).limit(limit))
        ).all()
        return list(rows)

    async def get_user(self, user_id: uuid.UUID) -> User | None:
        return await self._db.scalar(select(User).where(User.id == user_id))

    async def get_user_by_email(self, email: str) -> User | None:
        return await self._db.scalar(
            select(User).where(func.lower(User.email) == email.strip().lower())
        )

    async def get_doctor_by_registry(self, registry_id: str) -> Doctor | None:
        return await self._db.scalar(select(Doctor).where(Doctor.registry_id == registry_id.strip()))

    async def list_hospitals(self) -> list[Hospital]:
        rows = (await self._db.scalars(select(Hospital).order_by(Hospital.name.asc()))).all()
        return list(rows)

    async def get_hospital(self, hospital_id: uuid.UUID) -> Hospital | None:
        return await self._db.scalar(select(Hospital).where(Hospital.id == hospital_id))

    async def list_pharmacies(self) -> list[Pharmacy]:
        rows = (await self._db.scalars(select(Pharmacy).order_by(Pharmacy.name.asc()))).all()
        return list(rows)

    async def get_pharmacy(self, pharmacy_id: uuid.UUID) -> Pharmacy | None:
        return await self._db.scalar(select(Pharmacy).where(Pharmacy.id == pharmacy_id))

    async def get_pharmacy_by_license(self, license_number: str) -> Pharmacy | None:
        return await self._db.scalar(
            select(Pharmacy).where(Pharmacy.license_number == license_number.strip())
        )

    async def add(self, obj: object) -> None:
        self._db.add(obj)  # type: ignore[arg-type]

    async def list_emergency_overrides(self) -> list[EmergencyOverride]:
        rows = (
            await self._db.scalars(
                select(EmergencyOverride).order_by(EmergencyOverride.created_at.desc())
            )
        ).all()
        return list(rows)

    async def get_override(self, override_id: uuid.UUID) -> EmergencyOverride | None:
        return await self._db.scalar(
            select(EmergencyOverride).where(EmergencyOverride.id == override_id)
        )

    async def get_system_counts(self) -> dict[str, int]:
        total_users = await self._db.scalar(select(func.count()).select_from(User)) or 0
        verified_doctors = (
            await self._db.scalar(
                select(func.count()).select_from(Doctor).where(Doctor.verified_at.is_not(None))
            )
            or 0
        )
        pending_doctors = (
            await self._db.scalar(
                select(func.count()).select_from(Doctor).where(Doctor.verified_at.is_(None))
            )
            or 0
        )
        active_consents = (
            await self._db.scalar(
                select(func.count()).select_from(Consent).where(Consent.status == "approved")
            )
            or 0
        )
        active_prescriptions = (
            await self._db.scalar(
                select(func.count())
                .select_from(Prescription)
                .where(Prescription.status.in_(["active", "partly_dispensed"]))
            )
            or 0
        )
        total_dispenses = (
            await self._db.scalar(select(func.count()).select_from(DispenseLedger)) or 0
        )
        pending_overrides = (
            await self._db.scalar(
                select(func.count())
                .select_from(EmergencyOverride)
                .where(EmergencyOverride.review_status == "pending")
            )
            or 0
        )
        return {
            "total_users": int(total_users),
            "verified_doctors": int(verified_doctors),
            "pending_doctors": int(pending_doctors),
            "active_consents": int(active_consents),
            "active_prescriptions": int(active_prescriptions),
            "total_dispenses": int(total_dispenses),
            "pending_overrides": int(pending_overrides),
        }

    async def add_notifications(self, notifications: list[Notification]) -> None:
        self._db.add_all(notifications)

    async def save(self) -> None:
        await self._db.commit()
