import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_actor, require_roles
from app.db.session import get_db
from app.domain.policy import Actor, Role
from app.integrations.notifications import PushProviderProtocol, get_push_provider
from app.modules.appointments.repository import AppointmentRepository
from app.modules.appointments.schemas import (
    AppointmentCreateRequest,
    AppointmentListResponse,
    AppointmentRescheduleRequest,
    AppointmentResponse,
    SlotListResponse,
)
from app.modules.appointments.service import AppointmentService

router = APIRouter(prefix="/appointments", tags=["Appointments"])


def _get_appointment_service(
    db: AsyncSession = Depends(get_db),
    push: PushProviderProtocol = Depends(get_push_provider),
) -> AppointmentService:
    return AppointmentService(repo=AppointmentRepository(db), push=push)


@router.get(
    "/slots",
    response_model=SlotListResponse,
    summary="Get available appointment slots for a verified doctor",
)
async def get_available_slots(
    doctor_id: uuid.UUID = Query(...),
    _actor: Actor = Depends(get_current_actor),
    service: AppointmentService = Depends(_get_appointment_service),
) -> SlotListResponse:
    return await service.get_available_slots(doctor_id)


@router.post(
    "",
    response_model=AppointmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Book an appointment (double-booking prevented)",
)
async def book_appointment(
    payload: AppointmentCreateRequest,
    actor: Actor = Depends(require_roles(Role.PATIENT)),
    service: AppointmentService = Depends(_get_appointment_service),
) -> AppointmentResponse:
    return await service.book_appointment(actor, payload)


@router.get(
    "",
    response_model=AppointmentListResponse,
    summary="List appointments for current patient or doctor",
)
async def list_appointments(
    actor: Actor = Depends(get_current_actor),
    service: AppointmentService = Depends(_get_appointment_service),
) -> AppointmentListResponse:
    return await service.list_my_appointments(actor)


@router.post(
    "/{appointment_id}/reschedule",
    response_model=AppointmentResponse,
    summary="Reschedule an appointment",
)
async def reschedule_appointment(
    appointment_id: uuid.UUID,
    payload: AppointmentRescheduleRequest,
    actor: Actor = Depends(get_current_actor),
    service: AppointmentService = Depends(_get_appointment_service),
) -> AppointmentResponse:
    return await service.reschedule(actor, appointment_id, payload)


@router.post(
    "/{appointment_id}/cancel",
    response_model=AppointmentResponse,
    summary="Cancel an appointment",
)
async def cancel_appointment(
    appointment_id: uuid.UUID,
    actor: Actor = Depends(get_current_actor),
    service: AppointmentService = Depends(_get_appointment_service),
) -> AppointmentResponse:
    return await service.cancel(actor, appointment_id)
