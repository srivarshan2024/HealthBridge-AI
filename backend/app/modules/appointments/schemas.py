import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class AppointmentCreateRequest(BaseModel):
    doctor_id: uuid.UUID
    slot: datetime
    appointment_type: Literal["in_person", "online"] = "in_person"


class AppointmentRescheduleRequest(BaseModel):
    new_slot: datetime


class AppointmentResponse(BaseModel):
    id: uuid.UUID
    patient_id: uuid.UUID
    doctor_id: uuid.UUID
    slot: datetime
    status: str
    appointment_type: str


class AppointmentListResponse(BaseModel):
    items: list[AppointmentResponse]


class SlotListResponse(BaseModel):
    doctor_id: uuid.UUID
    available_slots: list[datetime]
