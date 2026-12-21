import uuid
from datetime import UTC, datetime

from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Appointment, Doctor, Notification


class AppointmentRepository:
    """Database access for appointments and doctor availability."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def is_verified_doctor(self, doctor_id: uuid.UUID) -> bool:
        doc = await self._db.scalar(
            select(Doctor).where(Doctor.user_id == doctor_id, Doctor.verified_at.is_not(None))
        )
        return doc is not None

    async def list_booked_slots(self, doctor_id: uuid.UUID, from_dt: datetime) -> set[datetime]:
        rows = (
            await self._db.scalars(
                select(Appointment.slot).where(
                    Appointment.doctor_id == doctor_id,
                    Appointment.status == "booked",
                    Appointment.slot >= from_dt,
                )
            )
        ).all()
        return {(s.replace(tzinfo=UTC) if s.tzinfo is None else s.astimezone(UTC)) for s in rows}

    async def create_appointment(
        self, appt: Appointment, notif: Notification
    ) -> Appointment | None:
        self._db.add(appt)
        self._db.add(notif)
        try:
            await self._db.commit()
        except IntegrityError:
            await self._db.rollback()
            return None
        await self._db.refresh(appt)
        return appt

    async def get_appointment(self, appt_id: uuid.UUID) -> Appointment | None:
        return await self._db.scalar(select(Appointment).where(Appointment.id == appt_id))

    async def list_for_actor(self, user_id: uuid.UUID) -> list[Appointment]:
        rows = (
            await self._db.scalars(
                select(Appointment)
                .where(or_(Appointment.patient_id == user_id, Appointment.doctor_id == user_id))
                .order_by(Appointment.slot.asc())
            )
        ).all()
        return list(rows)

    async def save(self) -> bool:
        try:
            await self._db.commit()
            return True
        except IntegrityError:
            await self._db.rollback()
            return False
