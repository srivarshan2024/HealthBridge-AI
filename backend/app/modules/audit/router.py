from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import require_roles
from app.db.session import get_db
from app.domain.policy import Actor, Role
from app.modules.audit.repository import AuditRepository
from app.modules.audit.schemas import AccessHistoryResponse, AuditVerifyResponse
from app.modules.audit.service import AuditService

router = APIRouter(tags=["Audit"])


def _get_audit_service(db: AsyncSession = Depends(get_db)) -> AuditService:
    return AuditService(repo=AuditRepository(db))


@router.get(
    "/audit/verify",
    response_model=AuditVerifyResponse,
    summary="Verify tamper-evident audit hash chain (admin only)",
)
async def verify_audit_chain(
    actor: Actor = Depends(require_roles(Role.ADMIN)),
    service: AuditService = Depends(_get_audit_service),
) -> AuditVerifyResponse:
    return await service.verify_chain(actor)


@router.get(
    "/patients/me/access-history",
    response_model=AccessHistoryResponse,
    summary="Get patient record access history",
)
async def get_my_access_history(
    actor: Actor = Depends(require_roles(Role.PATIENT)),
    service: AuditService = Depends(_get_audit_service),
) -> AccessHistoryResponse:
    return await service.get_patient_access_history(actor)
