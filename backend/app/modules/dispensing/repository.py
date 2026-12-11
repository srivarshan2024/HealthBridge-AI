import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models import DispenseLedger, IdempotencyKey, Prescription, PrescriptionItem


class DispensingRepository:
    """Database access for pharmacy verification, locked dispensing, and ledger."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_by_qr_token(self, qr_token: str, for_update: bool = False) -> Prescription | None:
        stmt = (
            select(Prescription)
            .options(selectinload(Prescription.items))
            .where(Prescription.qr_token == qr_token)
        )
        if for_update:
            bind = self._db.get_bind()
            if bind is not None and bind.dialect.name == "postgresql":
                stmt = stmt.with_for_update()
        return await self._db.scalar(stmt)

    async def lock_item(self, item_id: uuid.UUID) -> PrescriptionItem | None:
        stmt = select(PrescriptionItem).where(PrescriptionItem.id == item_id)
        bind = self._db.get_bind()
        if bind is not None and bind.dialect.name == "postgresql":
            stmt = stmt.with_for_update()
        return await self._db.scalar(stmt)

    async def get_idempotency_record(self, scope: str, key: str) -> IdempotencyKey | None:
        return await self._db.scalar(
            select(IdempotencyKey).where(
                IdempotencyKey.scope == scope,
                IdempotencyKey.key == key,
            )
        )

    async def list_pharmacy_ledger(
        self, pharmacy_id: uuid.UUID, limit: int = 50
    ) -> list[DispenseLedger]:
        rows = (
            await self._db.scalars(
                select(DispenseLedger)
                .where(DispenseLedger.pharmacy_id == pharmacy_id)
                .order_by(DispenseLedger.dispensed_at.desc())
                .limit(limit)
            )
        ).all()
        return list(rows)
