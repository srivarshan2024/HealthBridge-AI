import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_actor, require_roles
from app.db.session import get_db
from app.domain.policy import Actor, Role
from app.modules.checkins.repository import CheckinRepository
from app.modules.checkins.schemas import (
    CheckinCreateRequest,
    CheckinItemResponse,
    CheckinSummaryResponse,
)
from app.modules.checkins.service import CheckinService
from app.modules.consent.router import get_consent_service
from app.modules.consent.service import ConsentService

router = APIRouter(prefix="/checkins", tags=["Daily Check-ins"])


def _get_checkin_service(
    db: AsyncSession = Depends(get_db),
    consent_service: ConsentService = Depends(get_consent_service),
) -> CheckinService:
    return CheckinService(repo=CheckinRepository(db), consent_service=consent_service)


@router.post(
    "",
    response_model=CheckinItemResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit daily wellness check-in (one per patient per day)",
)
async def submit_checkin(
    payload: CheckinCreateRequest,
    actor: Actor = Depends(require_roles(Role.PATIENT)),
    service: CheckinService = Depends(_get_checkin_service),
) -> CheckinItemResponse:
    return await service.submit_checkin(actor, payload)


@router.get(
    "/summary",
    response_model=CheckinSummaryResponse,
    summary="Get check-in streak, 7-day summary, and trend alerts",
)
async def get_checkin_summary(
    patient_id: uuid.UUID | None = Query(default=None),
    actor: Actor = Depends(get_current_actor),
    service: CheckinService = Depends(_get_checkin_service),
) -> CheckinSummaryResponse:
    return await service.get_summary(actor, patient_id)
