import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class ConsentRequestCreate(BaseModel):
    patient_id: uuid.UUID
    scope: str = Field(default="records:read", min_length=3, max_length=256)
    purpose: str = Field(min_length=3, max_length=256)
    duration_hours: int = Field(default=24, ge=1, le=168)


class ConsentDecisionRequest(BaseModel):
    decision: Literal["approved", "denied"]
    duration_hours: int = Field(default=24, ge=1, le=168)


class ConsentResponse(BaseModel):
    id: uuid.UUID
    patient_id: uuid.UUID
    requester_id: uuid.UUID
    scope: str
    valid_from: datetime
    valid_to: datetime
    status: str
    purpose: str
    created_at: datetime


class ConsentListResponse(BaseModel):
    items: list[ConsentResponse]


class EmergencyOverrideRequest(BaseModel):
    patient_id: uuid.UUID
    reason_code: str = Field(min_length=2, max_length=64)
    justification: str = Field(min_length=10, max_length=1000)


class EmergencyOverrideResponse(BaseModel):
    id: uuid.UUID
    doctor_id: uuid.UUID
    patient_id: uuid.UUID
    reason_code: str
    valid_until: datetime
    review_status: str
