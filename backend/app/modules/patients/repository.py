import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Patient, User


class PatientRepository:
    """Database access for patient profiles and ABHA lookups."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_patient_with_user(self, user_id: uuid.UUID) -> tuple[User, Patient] | None:
        stmt = (
            select(User, Patient)
            .join(Patient, Patient.user_id == User.id)
            .where(User.id == user_id, User.role == "patient")
        )
        row = (await self._db.execute(stmt)).first()
        if row is None:
            return None
        return row[0], row[1]

    async def find_by_abha_hash(self, abha_hash: str) -> User | None:
        return await self._db.scalar(
            select(User).where(
                User.abha_number_hash == abha_hash,
                User.role == "patient",
                User.status == "active",
            )
        )

    async def save(self) -> None:
        await self._db.commit()
