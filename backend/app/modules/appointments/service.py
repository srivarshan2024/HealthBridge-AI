import uuid
from datetime import UTC, datetime, timedelta

from fastapi import status

from app.core.errors import AppError
from app.db.models import Appointment, Notification
from app.domain.policy import Action, Actor, ResourceContext, can
from app.integrations.notifications import PushProviderProtocol
from app.modules.appointments.repository import AppointmentRepository
from app.modules.appointments.schemas import (
    AppointmentCreateRequest,
    AppointmentListResponse,
    AppointmentRescheduleRequest,
    AppointmentResponse,
    SlotListResponse,
)


def _to_response(a: Appointment) -> AppointmentResponse:
    return AppointmentResponse(
        id=a.id,
        patient_id=a.patient_id,
        doctor_id=a.doctor_id,
        slot=a.slot,
        status=a.status,
        appointment_type=a.appointment_type,
    )


class AppointmentService:
    """Business logic for appointment slots, booking, rescheduling, and cancellation."""

    def __init__(self, repo: AppointmentRepository, push: PushProviderProtocol) -> None:
        self._repo = repo
        self._push = push

    async def get_available_slots(self, doctor_id: uuid.UUID) -> SlotListResponse:
        if not await self._repo.is_verified_doctor(doctor_id):
            raise AppError(
                code="DOCTOR_NOT_FOUND",
                message="Verified doctor not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        now = datetime.now(UTC).replace(minute=0, second=0, microsecond=0) + timedelta(hours=1)
        booked = await self._repo.list_booked_slots(doctor_id, now)
        candidates = [now + timedelta(minutes=30 * i) for i in range(16)]
        available = [s for s in candidates if s not in booked]
        return SlotListResponse(doctor_id=doctor_id, available_slots=available)

    async def book_appointment(
        self, actor: Actor, payload: AppointmentCreateRequest
    ) -> AppointmentResponse:
        if not can(
            actor,
            Action.APPOINTMENT_BOOK,
            ResourceContext("appointment", patient_id=actor.user_id),
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Only patients may book appointments",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        if not await self._repo.is_verified_doctor(payload.doctor_id):
            raise AppError(
                code="DOCTOR_NOT_FOUND",
                message="Verified doctor not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        slot_utc = (
            payload.slot.replace(tzinfo=UTC)
            if payload.slot.tzinfo is None
            else payload.slot.astimezone(UTC)
        )
        if slot_utc <= datetime.now(UTC):
            raise AppError(
                code="INVALID_SLOT",
                message="Appointment slot must be in the future",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            )

        appt = Appointment(
            patient_id=actor.user_id,
            doctor_id=payload.doctor_id,
            slot=slot_utc,
            status="booked",
            appointment_type=payload.appointment_type,
        )
        notif = Notification(
            user_id=actor.user_id,
            channel="push",
            event_type="appointment_booked",
            title="Appointment Confirmed",
            body=(
                f"Your {payload.appointment_type} appointment is booked for {slot_utc.isoformat()}."
            ),
            delivery_status="sent",
        )
        created = await self._repo.create_appointment(appt, notif)
        if created is None:
            raise AppError(
                code="SLOT_ALREADY_BOOKED",
                message="This doctor slot is already booked",
                status_code=status.HTTP_409_CONFLICT,
            )
        await self._push.send_push(str(actor.user_id), notif.title, notif.body)
        return _to_response(created)

    async def list_my_appointments(self, actor: Actor) -> AppointmentListResponse:
        rows = await self._repo.list_for_actor(actor.user_id)
        return AppointmentListResponse(items=[_to_response(a) for a in rows])

    async def reschedule(
        self,
        actor: Actor,
        appointment_id: uuid.UUID,
        payload: AppointmentRescheduleRequest,
    ) -> AppointmentResponse:
        appt = await self._repo.get_appointment(appointment_id)
        if appt is None:
            raise AppError(
                code="APPOINTMENT_NOT_FOUND",
                message="Appointment not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        if not can(
            actor,
            Action.APPOINTMENT_MANAGE,
            ResourceContext("appointment", patient_id=appt.patient_id, doctor_id=appt.doctor_id),
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Not authorized to reschedule this appointment",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        new_slot = (
            payload.new_slot.replace(tzinfo=UTC)
            if payload.new_slot.tzinfo is None
            else payload.new_slot.astimezone(UTC)
        )
        appt.slot = new_slot
        appt.status = "booked"
        if not await self._repo.save():
            raise AppError(
                code="SLOT_ALREADY_BOOKED",
                message="The new slot is already booked",
                status_code=status.HTTP_409_CONFLICT,
            )
        return _to_response(appt)

    async def cancel(self, actor: Actor, appointment_id: uuid.UUID) -> AppointmentResponse:
        appt = await self._repo.get_appointment(appointment_id)
        if appt is None:
            raise AppError(
                code="APPOINTMENT_NOT_FOUND",
                message="Appointment not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        if not can(
            actor,
            Action.APPOINTMENT_MANAGE,
            ResourceContext("appointment", patient_id=appt.patient_id, doctor_id=appt.doctor_id),
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Not authorized to cancel this appointment",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        appt.status = "cancelled"
        await self._repo.save()
        return _to_response(appt)
