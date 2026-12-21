import uuid
from datetime import date

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Checkin, Notification


class CheckinRepository:
    """Database access for daily patient check-ins."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def create_checkin(
        self, checkin: Checkin, notif: Notification | None = None
    ) -> Checkin | None:
        self._db.add(checkin)
        if notif is not None:
            self._db.add(notif)
        try:
            await self._db.commit()
        except IntegrityError:
            await self._db.rollback()
            return None
        await self._db.refresh(checkin)
        return checkin

    async def list_recent(self, patient_id: uuid.UUID, limit: int = 30) -> list[Checkin]:
        rows = (
            await self._db.scalars(
                select(Checkin)
                .where(Checkin.patient_id == patient_id)
                .order_by(Checkin.date.desc())
                .limit(limit)
            )
        ).all()
        return list(rows)

    async def list_since(self, patient_id: uuid.UUID, since: date) -> list[Checkin]:
        rows = (
            await self._db.scalars(
                select(Checkin)
                .where(Checkin.patient_id == patient_id, Checkin.date >= since)
                .order_by(Checkin.date.desc())
            )
        ).all()
        return list(rows)
