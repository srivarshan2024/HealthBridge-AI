from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limit
from app.core.security import get_current_actor, require_roles
from app.db.session import get_db
from app.domain.policy import Actor, Role
from app.modules.patients.repository import PatientRepository
from app.modules.patients.schemas import (
    PatientABHALookupResponse,
    PatientProfileResponse,
    PatientProfileUpdateRequest,
)
from app.modules.patients.service import PatientService

router = APIRouter(prefix="/patients", tags=["Patients"])


def _get_patient_service(
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> PatientService:
    return PatientService(repo=PatientRepository(db), settings=settings)


@router.get(
    "/me",
    response_model=PatientProfileResponse,
    summary="Get current patient profile",
)
async def get_my_patient_profile(
    actor: Actor = Depends(require_roles(Role.PATIENT)),
    service: PatientService = Depends(_get_patient_service),
) -> PatientProfileResponse:
    return await service.get_my_profile(actor)


@router.patch(
    "/me",
    response_model=PatientProfileResponse,
    summary="Update current patient profile",
)
async def update_my_patient_profile(
    payload: PatientProfileUpdateRequest,
    actor: Actor = Depends(require_roles(Role.PATIENT)),
    service: PatientService = Depends(_get_patient_service),
) -> PatientProfileResponse:
    return await service.update_my_profile(actor, payload)


@router.get(
    "/lookup",
    response_model=PatientABHALookupResponse,
    dependencies=[Depends(rate_limit("abha_lookup", "20/minute"))],
    summary="Look up patient by ABHA (returns initials and masked ID only until consent)",
)
async def lookup_patient_by_abha(
    abha: str = Query(min_length=14, max_length=20),
    actor: Actor = Depends(get_current_actor),
    service: PatientService = Depends(_get_patient_service),
) -> PatientABHALookupResponse:
    return await service.lookup_by_abha(actor, abha)
