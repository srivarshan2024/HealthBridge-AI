import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limit
from app.core.security import get_current_actor, require_roles
from app.db.session import get_db
from app.domain.policy import Actor, Role
from app.integrations.hospital_adapter import (
    HospitalAdapterProtocol,
    RecordCache,
    get_hospital_adapter,
    get_record_cache,
)
from app.modules.audit.repository import AuditRepository
from app.modules.audit.service import AuditService
from app.modules.consent.repository import ConsentRepository
from app.modules.consent.schemas import (
    ConsentDecisionRequest,
    ConsentListResponse,
    ConsentRequestCreate,
    ConsentResponse,
    EmergencyOverrideRequest,
    EmergencyOverrideResponse,
)
from app.modules.consent.service import ConsentService

router = APIRouter(prefix="/consents", tags=["Consents"])


def get_consent_service(
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
    hospital_adapter: HospitalAdapterProtocol = Depends(get_hospital_adapter),
    record_cache: RecordCache = Depends(get_record_cache),
) -> ConsentService:
    return ConsentService(
        repo=ConsentRepository(db),
        audit=AuditService(AuditRepository(db)),
        hospital_adapter=hospital_adapter,
        record_cache=record_cache,
        settings=settings,
    )


@router.post(
    "/requests",
    response_model=ConsentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Doctor requests patient consent",
)
async def request_consent(
    payload: ConsentRequestCreate,
    actor: Actor = Depends(require_roles(Role.DOCTOR)),
    service: ConsentService = Depends(get_consent_service),
) -> ConsentResponse:
    return await service.request_consent(actor, payload)


@router.get(
    "",
    response_model=ConsentListResponse,
    summary="List consents for current patient or doctor",
)
async def list_consents(
    actor: Actor = Depends(get_current_actor),
    service: ConsentService = Depends(get_consent_service),
) -> ConsentListResponse:
    return await service.list_my_consents(actor)


@router.post(
    "/{consent_id}/decide",
    response_model=ConsentResponse,
    summary="Patient approves or denies a consent request",
)
async def decide_consent(
    consent_id: uuid.UUID,
    payload: ConsentDecisionRequest,
    actor: Actor = Depends(require_roles(Role.PATIENT)),
    service: ConsentService = Depends(get_consent_service),
) -> ConsentResponse:
    return await service.decide_consent(actor, consent_id, payload)


@router.post(
    "/{consent_id}/revoke",
    response_model=ConsentResponse,
    summary="Patient revokes an approved consent immediately",
)
async def revoke_consent(
    consent_id: uuid.UUID,
    actor: Actor = Depends(require_roles(Role.PATIENT)),
    service: ConsentService = Depends(get_consent_service),
) -> ConsentResponse:
    return await service.revoke_consent(actor, consent_id)


@router.post(
    "/emergency-override",
    response_model=EmergencyOverrideResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("emergency_override", "5/hour"))],
    summary="Verified doctor invokes time-limited emergency override",
)
async def emergency_override(
    payload: EmergencyOverrideRequest,
    actor: Actor = Depends(require_roles(Role.DOCTOR)),
    service: ConsentService = Depends(get_consent_service),
) -> EmergencyOverrideResponse:
    return await service.emergency_override(actor, payload)
