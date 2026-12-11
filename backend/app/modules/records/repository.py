import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Doctor, Record


class RecordRepository:
    """Database access for platform-created FHIR records and OCR drafts."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_doctor_hospital_id(self, doctor_id: uuid.UUID) -> uuid.UUID | None:
        return await self._db.scalar(select(Doctor.hospital_id).where(Doctor.user_id == doctor_id))

    async def list_patient_records(
        self, patient_id: uuid.UUID, include_pending: bool = False
    ) -> list[Record]:
        stmt = select(Record).where(Record.patient_id == patient_id)
        if not include_pending:
            stmt = stmt.where(Record.status == "final")
        stmt = stmt.order_by(Record.created_at.desc())
        rows = (await self._db.scalars(stmt)).all()
        return list(rows)

    async def get_record(self, record_id: uuid.UUID) -> Record | None:
        return await self._db.scalar(select(Record).where(Record.id == record_id))

    async def create_record(self, record: Record) -> Record:
        self._db.add(record)
        await self._db.commit()
        await self._db.refresh(record)
        return record

    async def save(self) -> None:
        await self._db.commit()
