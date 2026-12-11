import uuid
from datetime import date

from pydantic import BaseModel, Field


class PatientProfileResponse(BaseModel):
    user_id: uuid.UUID
    name: str
    phone: str | None
    abha_masked: str | None
    aadhaar_verified: bool
    date_of_birth: date
    blood_group: str | None
    conditions: list[str]
    allergies: list[str]


class PatientProfileUpdateRequest(BaseModel):
    blood_group: str | None = Field(default=None, max_length=16)
    conditions: list[str] | None = None
    allergies: list[str] | None = None


class PatientABHALookupResponse(BaseModel):
    """Privacy-preserving lookup response: initials and masked ABHA only until consent."""

    patient_id: uuid.UUID
    initials: str
    abha_masked: str
