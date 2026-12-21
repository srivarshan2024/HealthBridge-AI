import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import require_roles
from app.db.session import get_db
from app.domain.policy import Actor, Role
from app.modules.admin.repository import AdminRepository
from app.modules.admin.schemas import (
    AdminCreateDoctorRequest,
    AdminCreatePharmacistRequest,
    AdminMetricsResponse,
    AdminUserItem,
    AdminUserListResponse,
    BreachReportRequest,
    BreachReportResponse,
    EmergencyOverrideItem,
    EmergencyOverrideListResponse,
    HospitalListResponse,
    OverrideReviewRequest,
    PharmacyCreateRequest,
    PharmacyListItem,
    PharmacyListResponse,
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
    "/hospitals",
    response_model=HospitalListResponse,
    summary="List hospitals (for admin doctor provisioning)",
)
async def list_hospitals(
    actor: Actor = Depends(require_roles(Role.ADMIN)),
    service: AdminService = Depends(_get_admin_service),
) -> HospitalListResponse:
    return await service.list_hospitals(actor)


@router.get(
    "/pharmacies",
    response_model=PharmacyListResponse,
    summary="List pharmacies (for admin pharmacist provisioning)",
)
async def list_pharmacies(
    actor: Actor = Depends(require_roles(Role.ADMIN)),
    service: AdminService = Depends(_get_admin_service),
) -> PharmacyListResponse:
    return await service.list_pharmacies(actor)


@router.post(
    "/pharmacies",
    response_model=PharmacyListItem,
    status_code=status.HTTP_201_CREATED,
    summary="Create a pharmacy",
)
async def create_pharmacy(
    payload: PharmacyCreateRequest,
    actor: Actor = Depends(require_roles(Role.ADMIN)),
    service: AdminService = Depends(_get_admin_service),
) -> PharmacyListItem:
    return await service.create_pharmacy(actor, payload)


@router.post(
    "/users/doctors",
    response_model=AdminUserItem,
    status_code=status.HTTP_201_CREATED,
    summary="Create a doctor user and profile (set password for login; TOTP may be required by policy)",
)
async def create_doctor_user(
    payload: AdminCreateDoctorRequest,
    actor: Actor = Depends(require_roles(Role.ADMIN)),
    service: AdminService = Depends(_get_admin_service),
) -> AdminUserItem:
    return await service.create_doctor(actor, payload)


@router.post(
    "/users/pharmacists",
    response_model=AdminUserItem,
    status_code=status.HTTP_201_CREATED,
    summary="Create a pharmacist user linked to a pharmacy",
)
async def create_pharmacist_user(
    payload: AdminCreatePharmacistRequest,
    actor: Actor = Depends(require_roles(Role.ADMIN)),
    service: AdminService = Depends(_get_admin_service),
) -> AdminUserItem:
    return await service.create_pharmacist(actor, payload)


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
