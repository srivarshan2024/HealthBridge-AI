import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class PrescriptionItemCreate(BaseModel):
    drug_code: str = Field(min_length=2, max_length=64)
    dose: str = Field(min_length=1, max_length=64)
    frequency: str = Field(min_length=2, max_length=16)  # OD, BD, TDS, QID, HS
    days: int = Field(ge=1, le=90)
    refills_allowed: int = Field(default=0, ge=0, le=6)


class PrescriptionCreateRequest(BaseModel):
    patient_id: uuid.UUID
    course_type: Literal["short_course", "long_term"] = "short_course"
    items: list[PrescriptionItemCreate] = Field(min_length=1, max_length=10)


class PrescriptionItemResponse(BaseModel):
    id: uuid.UUID
    drug_code: str
    dose: str
    frequency: str
    total_qty: int
    remaining_qty: int
    refills_allowed: int
    refills_used: int
    taper_required: bool


class PrescriptionResponse(BaseModel):
    id: uuid.UUID
    patient_id: uuid.UUID
    doctor_id: uuid.UUID
    valid_from: datetime
    valid_to: datetime
    status: str
    course_type: str
    signature: str | None
    qr_token: str | None
    items: list[PrescriptionItemResponse]


class PrescriptionListResponse(BaseModel):
    items: list[PrescriptionResponse]


class PrescriptionExtendRequest(BaseModel):
    appointment_id: uuid.UUID
    extra_days: int = Field(ge=1, le=30)
    reason: str = Field(min_length=5, max_length=500)


class DoctorPublicKeyResponse(BaseModel):
    doctor_id: uuid.UUID
    algorithm: str = "Ed25519"
    public_key_pem: str
