import uuid

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models import (
    Appointment,
    Doctor,
    FormularyDrug,
    Notification,
    Patient,
    Prescription,
    PrescriptionExtension,
)


class PrescriptionRepository:
    """Database access for prescriptions, formulary validation, and extensions."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_patient(self, patient_id: uuid.UUID) -> Patient | None:
        return await self._db.scalar(select(Patient).where(Patient.user_id == patient_id))

    async def get_doctor(self, doctor_id: uuid.UUID) -> Doctor | None:
        return await self._db.scalar(select(Doctor).where(Doctor.user_id == doctor_id))

    async def get_formulary_drugs(self, codes: list[str]) -> dict[str, FormularyDrug]:
        rows = (
            await self._db.scalars(select(FormularyDrug).where(FormularyDrug.drug_code.in_(codes)))
        ).all()
        return {d.drug_code: d for d in rows}

    async def create_prescription(self, rx: Prescription) -> Prescription:
        self._db.add(rx)
        await self._db.commit()
        return await self.get_prescription(rx.id)  # type: ignore[return-value]

    async def get_prescription(self, rx_id: uuid.UUID) -> Prescription | None:
        return await self._db.scalar(
            select(Prescription)
            .options(selectinload(Prescription.items))
            .where(Prescription.id == rx_id)
        )

    async def list_for_actor(self, user_id: uuid.UUID) -> list[Prescription]:
        rows = (
            await self._db.scalars(
                select(Prescription)
                .options(selectinload(Prescription.items))
                .where(or_(Prescription.patient_id == user_id, Prescription.doctor_id == user_id))
                .order_by(Prescription.created_at.desc())
            )
        ).all()
        return list(rows)

    async def get_online_appointment(
        self, appointment_id: uuid.UUID, patient_id: uuid.UUID, doctor_id: uuid.UUID
    ) -> Appointment | None:
        return await self._db.scalar(
            select(Appointment).where(
                Appointment.id == appointment_id,
                Appointment.patient_id == patient_id,
                Appointment.doctor_id == doctor_id,
                Appointment.appointment_type == "online",
            )
        )

    async def count_extensions(self, prescription_id: uuid.UUID) -> int:
        rows = (
            await self._db.scalars(
                select(PrescriptionExtension.id).where(
                    PrescriptionExtension.prescription_id == prescription_id
                )
            )
        ).all()
        return len(rows)

    async def add_extension(self, ext: PrescriptionExtension) -> None:
        self._db.add(ext)

    async def add_notification(self, notif: Notification) -> None:
        self._db.add(notif)

    async def save(self) -> None:
        await self._db.commit()
