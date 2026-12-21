import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Doctor, Hospital, User


class DoctorRepository:
    """Database access for doctor profiles and verification."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_doctor_with_details(
        self, user_id: uuid.UUID
    ) -> tuple[User, Doctor, Hospital] | None:
        stmt = (
            select(User, Doctor, Hospital)
            .join(Doctor, Doctor.user_id == User.id)
            .join(Hospital, Hospital.id == Doctor.hospital_id)
            .where(User.id == user_id, User.role == "doctor")
        )
        row = (await self._db.execute(stmt)).first()
        if row is None:
            return None
        return row[0], row[1], row[2]

    async def list_verified_doctors(
        self, cursor: uuid.UUID | None, limit: int
    ) -> list[tuple[User, Doctor, Hospital]]:
        stmt = (
            select(User, Doctor, Hospital)
            .join(Doctor, Doctor.user_id == User.id)
            .join(Hospital, Hospital.id == Doctor.hospital_id)
            .where(
                User.role == "doctor",
                User.status == "active",
                Doctor.verified_at.is_not(None),
            )
            .order_by(User.id.asc())
            .limit(limit + 1)
        )
        if cursor is not None:
            stmt = stmt.where(User.id > cursor)
        rows = (await self._db.execute(stmt)).all()
        return [(r[0], r[1], r[2]) for r in rows]

    async def save(self) -> None:
        await self._db.commit()
