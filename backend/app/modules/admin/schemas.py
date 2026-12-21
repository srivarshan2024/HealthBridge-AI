import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, EmailStr


class VerificationQueueItem(BaseModel):
    doctor_id: uuid.UUID
    name: str
    registry_id: str
    hospital_id: uuid.UUID
    specialty: str
    created_at: datetime


class VerificationQueueResponse(BaseModel):
    items: list[VerificationQueueItem]


class AdminUserItem(BaseModel):
    id: uuid.UUID
    role: str
    name: str
    abha_masked: str | None
    status: str


class AdminUserListResponse(BaseModel):
    items: list[AdminUserItem]


class UserStatusUpdateRequest(BaseModel):
    status: Literal["active", "suspended"]


class EmergencyOverrideItem(BaseModel):
    id: uuid.UUID
    doctor_id: uuid.UUID
    patient_id: uuid.UUID
    reason_code: str
    justification: str
    valid_until: datetime
    review_status: str


class EmergencyOverrideListResponse(BaseModel):
    items: list[EmergencyOverrideItem]


class OverrideReviewRequest(BaseModel):
    review_status: Literal["approved", "flagged"]


class AdminMetricsResponse(BaseModel):
    total_users: int
    verified_doctors: int
    pending_doctors: int
    active_consents: int
    active_prescriptions: int
    total_dispenses: int
    pending_overrides: int


class BreachReportRequest(BaseModel):
    summary: str = Field(min_length=10, max_length=1000)
    affected_user_ids: list[uuid.UUID] = Field(min_length=1, max_length=500)


class BreachReportResponse(BaseModel):
    notified_users: int
    audit_recorded: bool


class HospitalListItem(BaseModel):
    id: uuid.UUID
    name: str
    code: str
    city: str
    is_active: bool


class HospitalListResponse(BaseModel):
    items: list[HospitalListItem]


class PharmacyListItem(BaseModel):
    id: uuid.UUID
    name: str
    license_number: str
    city: str
    is_active: bool


class PharmacyListResponse(BaseModel):
    items: list[PharmacyListItem]


class PharmacyCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    license_number: str = Field(min_length=3, max_length=64)
    city: str = Field(min_length=2, max_length=120)


class AdminCreateDoctorRequest(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=128)
    registry_id: str = Field(min_length=2, max_length=64)
    hospital_id: uuid.UUID
    specialty: str = Field(min_length=2, max_length=120)
    verified: bool = False


class AdminCreatePharmacistRequest(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=128)
    pharmacy_id: uuid.UUID


