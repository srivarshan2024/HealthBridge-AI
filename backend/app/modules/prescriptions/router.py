import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_actor, require_roles
from app.db.session import get_db
from app.domain.policy import Actor, Role
from app.integrations.key_vault import KeyVaultProtocol, get_key_vault
from app.modules.audit.repository import AuditRepository
from app.modules.audit.service import AuditService
from app.modules.prescriptions.repository import PrescriptionRepository
from app.modules.prescriptions.schemas import (
    DoctorPublicKeyResponse,
    PrescriptionCreateRequest,
    PrescriptionExtendRequest,
    PrescriptionListResponse,
    PrescriptionResponse,
)
from app.modules.prescriptions.service import PrescriptionService

router = APIRouter(tags=["Prescriptions"])


def get_prescription_service(
    db: AsyncSession = Depends(get_db),
    vault: KeyVaultProtocol = Depends(get_key_vault),
) -> PrescriptionService:
    return PrescriptionService(
        repo=PrescriptionRepository(db),
        audit=AuditService(AuditRepository(db)),
        vault=vault,
    )


@router.post(
    "/prescriptions",
    response_model=PrescriptionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a draft prescription (verified doctor only)",
)
async def create_prescription(
    payload: PrescriptionCreateRequest,
    actor: Actor = Depends(require_roles(Role.DOCTOR)),
    service: PrescriptionService = Depends(get_prescription_service),
) -> PrescriptionResponse:
    return await service.create_draft(actor, payload)


@router.get(
    "/prescriptions",
    response_model=PrescriptionListResponse,
    summary="List prescriptions for current patient or doctor",
)
async def list_prescriptions(
    actor: Actor = Depends(get_current_actor),
    service: PrescriptionService = Depends(get_prescription_service),
) -> PrescriptionListResponse:
    return await service.list_my_prescriptions(actor)


@router.post(
    "/prescriptions/{prescription_id}/sign",
    response_model=PrescriptionResponse,
    summary="Sign prescription with Ed25519 and generate QR token",
)
async def sign_prescription(
    prescription_id: uuid.UUID,
    actor: Actor = Depends(require_roles(Role.DOCTOR)),
    service: PrescriptionService = Depends(get_prescription_service),
) -> PrescriptionResponse:
    return await service.sign_prescription(actor, prescription_id)


@router.post(
    "/prescriptions/{prescription_id}/revoke",
    response_model=PrescriptionResponse,
    summary="Revoke an active or partly-dispensed prescription",
)
async def revoke_prescription(
    prescription_id: uuid.UUID,
    actor: Actor = Depends(require_roles(Role.DOCTOR)),
    service: PrescriptionService = Depends(get_prescription_service),
) -> PrescriptionResponse:
    return await service.revoke_prescription(actor, prescription_id)


@router.post(
    "/prescriptions/{prescription_id}/extend",
    response_model=PrescriptionResponse,
    summary="Extend a prescription course after an online consultation",
)
async def extend_prescription(
    prescription_id: uuid.UUID,
    payload: PrescriptionExtendRequest,
    actor: Actor = Depends(require_roles(Role.DOCTOR)),
    service: PrescriptionService = Depends(get_prescription_service),
) -> PrescriptionResponse:
    return await service.extend_prescription(actor, prescription_id, payload)


@router.get(
    "/doctors/{doctor_id}/public-key",
    response_model=DoctorPublicKeyResponse,
    summary="Get doctor's Ed25519 public key for signature verification",
)
async def get_doctor_public_key(
    doctor_id: uuid.UUID,
    _actor: Actor = Depends(get_current_actor),
    service: PrescriptionService = Depends(get_prescription_service),
) -> DoctorPublicKeyResponse:
    return await service.get_doctor_public_key(doctor_id)
