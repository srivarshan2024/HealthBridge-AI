import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_actor, require_roles
from app.db.session import get_db
from app.domain.policy import Actor, Role
from app.integrations.doctor_registry import DoctorRegistryProtocol, get_doctor_registry
from app.modules.doctors.repository import DoctorRepository
from app.modules.doctors.schemas import (
    DoctorListResponse,
    DoctorProfileResponse,
    DoctorVerifyResponse,
)
from app.modules.doctors.service import DoctorService

router = APIRouter(prefix="/doctors", tags=["Doctors"])


def _get_doctor_service(
    db: AsyncSession = Depends(get_db),
    registry: DoctorRegistryProtocol = Depends(get_doctor_registry),
) -> DoctorService:
    return DoctorService(repo=DoctorRepository(db), registry=registry)


@router.get(
    "/me",
    response_model=DoctorProfileResponse,
    summary="Get current doctor profile and verification status",
)
async def get_my_doctor_profile(
    actor: Actor = Depends(require_roles(Role.DOCTOR)),
    service: DoctorService = Depends(_get_doctor_service),
) -> DoctorProfileResponse:
    return await service.get_my_profile(actor)


@router.get(
    "",
    response_model=DoctorListResponse,
    summary="List verified doctors (cursor-paginated)",
)
async def list_verified_doctors(
    cursor: uuid.UUID | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    _actor: Actor = Depends(get_current_actor),
    service: DoctorService = Depends(_get_doctor_service),
) -> DoctorListResponse:
    return await service.list_verified_doctors(cursor=cursor, limit=limit)


@router.post(
    "/{doctor_id}/verify",
    response_model=DoctorVerifyResponse,
    summary="Verify a doctor against the medical registry (admin only)",
)
async def verify_doctor(
    doctor_id: uuid.UUID,
    actor: Actor = Depends(require_roles(Role.ADMIN)),
    service: DoctorService = Depends(_get_doctor_service),
) -> DoctorVerifyResponse:
    return await service.verify_doctor(actor, doctor_id)
