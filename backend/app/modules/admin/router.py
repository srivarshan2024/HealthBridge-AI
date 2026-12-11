import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import require_roles
from app.db.session import get_db
from app.domain.policy import Actor, Role
from app.modules.admin.repository import AdminRepository
from app.modules.admin.schemas import (
    AdminMetricsResponse,
    AdminUserItem,
    AdminUserListResponse,
    BreachReportRequest,
    BreachReportResponse,
    EmergencyOverrideItem,
    EmergencyOverrideListResponse,
    OverrideReviewRequest,
    UserStatusUpdateRequest,
    VerificationQueueResponse,
)
from app.modules.admin.service import AdminService
from app.modules.audit.repository import AuditRepository
from app.modules.audit.service import AuditService

router = APIRouter(prefix="/admin", tags=["Admin"])


def _get_admin_service(db: AsyncSession = Depends(get_db)) -> AdminService:
    return AdminService(repo=AdminRepository(db), audit=AuditService(AuditRepository(db)))


@router.get(
    "/verification-queue",
    response_model=VerificationQueueResponse,
    summary="List unverified doctors awaiting registry verification",
)
async def get_verification_queue(
    actor: Actor = Depends(require_roles(Role.ADMIN)),
    service: AdminService = Depends(_get_admin_service),
) -> VerificationQueueResponse:
    return await service.get_verification_queue(actor)


@router.get(
    "/users",
    response_model=AdminUserListResponse,
    summary="List platform users (no medical content)",
)
async def list_users(
    actor: Actor = Depends(require_roles(Role.ADMIN)),
    service: AdminService = Depends(_get_admin_service),
) -> AdminUserListResponse:
    return await service.list_users(actor)


@router.patch(
    "/users/{user_id}/status",
    response_model=AdminUserItem,
    summary="Activate or suspend a user",
)
async def update_user_status(
    user_id: uuid.UUID,
    payload: UserStatusUpdateRequest,
    actor: Actor = Depends(require_roles(Role.ADMIN)),
    service: AdminService = Depends(_get_admin_service),
) -> AdminUserItem:
    return await service.update_user_status(actor, user_id, payload)


@router.get(
    "/emergency-overrides",
    response_model=EmergencyOverrideListResponse,
    summary="List emergency overrides for admin review",
)
async def list_emergency_overrides(
    actor: Actor = Depends(require_roles(Role.ADMIN)),
    service: AdminService = Depends(_get_admin_service),
) -> EmergencyOverrideListResponse:
    return await service.list_emergency_overrides(actor)


@router.post(
    "/emergency-overrides/{override_id}/review",
    response_model=EmergencyOverrideItem,
    summary="Approve or flag an emergency override",
)
async def review_emergency_override(
    override_id: uuid.UUID,
    payload: OverrideReviewRequest,
    actor: Actor = Depends(require_roles(Role.ADMIN)),
    service: AdminService = Depends(_get_admin_service),
) -> EmergencyOverrideItem:
    return await service.review_emergency_override(actor, override_id, payload)


@router.get(
    "/metrics",
    response_model=AdminMetricsResponse,
    summary="Get platform operational metrics",
)
async def get_admin_metrics(
    actor: Actor = Depends(require_roles(Role.ADMIN)),
    service: AdminService = Depends(_get_admin_service),
) -> AdminMetricsResponse:
    return await service.get_metrics(actor)


@router.post(
    "/breach-report",
    response_model=BreachReportResponse,
    summary="DPDP Act 2023 breach-report workflow (logs & notifies affected users)",
)
async def report_breach(
    payload: BreachReportRequest,
    actor: Actor = Depends(require_roles(Role.ADMIN)),
    service: AdminService = Depends(_get_admin_service),
) -> BreachReportResponse:
    return await service.report_breach(actor, payload)
