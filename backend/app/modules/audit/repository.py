import asyncio
import hashlib
import json
import uuid
from datetime import UTC, datetime

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import AuditLog, Doctor, Hospital, User

_AUDIT_LOCK = asyncio.Lock()
_GENESIS_PREV_HASH = "0" * 64


def compute_audit_hash(
    prev_hash: str,
    actor_id: uuid.UUID,
    action: str,
    resource: str,
    at: datetime,
) -> str:
    """Compute SHA-256 hash chain link using canonical JSON."""
    canonical = json.dumps(
        {
            "actor_id": str(actor_id),
            "action": action,
            "resource": resource,
            "at": at.astimezone(UTC).isoformat(),
        },
        separators=(",", ":"),
        sort_keys=True,
    )
    return hashlib.sha256((prev_hash + canonical).encode("utf-8")).hexdigest()


class AuditRepository:
    """Append-only serialized repository for the hash-chained audit_log."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def append_entry(
        self,
        actor_id: uuid.UUID,
        action: str,
        resource: str,
        at: datetime | None = None,
    ) -> AuditLog:
        timestamp = (at or datetime.now(UTC)).astimezone(UTC)
        async with _AUDIT_LOCK:
            bind = self._db.get_bind()
            if bind is not None and bind.dialect.name == "postgresql":
                await self._db.execute(text("SELECT pg_advisory_xact_lock(987654321)"))

            last = await self._db.scalar(
                select(AuditLog).order_by(AuditLog.at.desc(), AuditLog.id.desc()).limit(1)
            )
            prev_hash = last.hash if last is not None else _GENESIS_PREV_HASH
            digest = compute_audit_hash(prev_hash, actor_id, action, resource, timestamp)
            entry = AuditLog(
                actor_id=actor_id,
                action=action,
                resource=resource,
                prev_hash=prev_hash,
                hash=digest,
                at=timestamp,
            )
            self._db.add(entry)
            await self._db.commit()
            return entry

    async def list_all_ordered(self) -> list[AuditLog]:
        rows = (
            await self._db.scalars(select(AuditLog).order_by(AuditLog.at.asc(), AuditLog.id.asc()))
        ).all()
        return list(rows)

    async def list_patient_access_history(
        self, patient_id: uuid.UUID, limit: int = 50
    ) -> list[tuple[AuditLog, User | None, Hospital | None]]:
        pattern = f"%patient:{patient_id}%"
        stmt = (
            select(AuditLog, User, Hospital)
            .outerjoin(User, User.id == AuditLog.actor_id)
            .outerjoin(Doctor, Doctor.user_id == User.id)
            .outerjoin(Hospital, Hospital.id == Doctor.hospital_id)
            .where(AuditLog.resource.like(pattern))
            .order_by(AuditLog.at.desc())
            .limit(limit)
        )
        rows = (await self._db.execute(stmt)).all()
        return [(r[0], r[1], r[2]) for r in rows]
