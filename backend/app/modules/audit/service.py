import uuid
from datetime import UTC

from fastapi import status
from prometheus_client import Counter

from app.core.errors import AppError
from app.domain.policy import Action, Actor, ResourceContext, can
from app.modules.audit.repository import (
    _GENESIS_PREV_HASH,
    AuditRepository,
    compute_audit_hash,
)
from app.modules.audit.schemas import (
    AccessHistoryItem,
    AccessHistoryResponse,
    AuditVerifyResponse,
)

AUDIT_CHAIN_BREAKS = Counter(
    "healthbridge_audit_chain_breaks_total",
    "Total number of broken links detected in the audit hash chain",
)


class AuditService:
    """Service for recording, verifying, and querying tamper-evident audit logs."""

    def __init__(self, repo: AuditRepository) -> None:
        self._repo = repo

    async def record(self, actor_id: uuid.UUID, action: str, resource: str) -> None:
        await self._repo.append_entry(actor_id=actor_id, action=action, resource=resource)

    async def verify_chain(self, actor: Actor) -> AuditVerifyResponse:
        if not can(actor, Action.ADMIN_AUDIT_VERIFY, ResourceContext("audit_log")):
            raise AppError(
                code="FORBIDDEN",
                message="Only admins may verify the audit chain",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        entries = await self._repo.list_all_ordered()
        expected_prev = _GENESIS_PREV_HASH
        for entry in entries:
            at_utc = entry.at.replace(tzinfo=UTC) if entry.at.tzinfo is None else entry.at
            expected_hash = compute_audit_hash(
                expected_prev, entry.actor_id, entry.action, entry.resource, at_utc
            )
            if entry.prev_hash != expected_prev or entry.hash != expected_hash:
                AUDIT_CHAIN_BREAKS.inc()
                return AuditVerifyResponse(
                    valid=False,
                    total_entries=len(entries),
                    broken_entry_id=entry.id,
                )
            expected_prev = entry.hash

        return AuditVerifyResponse(valid=True, total_entries=len(entries))

    async def get_patient_access_history(self, actor: Actor) -> AccessHistoryResponse:
        if not can(
            actor,
            Action.PATIENT_ACCESS_HISTORY_READ,
            ResourceContext("audit_log", patient_id=actor.user_id),
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Only patients may view their own access history",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        rows = await self._repo.list_patient_access_history(actor.user_id)
        items = [
            AccessHistoryItem(
                audit_id=log.id,
                actor_id=log.actor_id,
                actor_name=user.name if user is not None else "System",
                hospital_name=hosp.name if hosp is not None else None,
                action=log.action,
                resource=log.resource,
                at=log.at,
            )
            for log, user, hosp in rows
        ]
        return AccessHistoryResponse(items=items)
