import uuid
from datetime import datetime

from pydantic import BaseModel


class DoctorProfileResponse(BaseModel):
    user_id: uuid.UUID
    name: str
    registry_id: str
    hospital_id: uuid.UUID
    hospital_name: str
    specialty: str
    verified: bool
    verified_at: datetime | None
    verification_source: str | None


class DoctorListResponse(BaseModel):
    items: list[DoctorProfileResponse]
    next_cursor: uuid.UUID | None


class DoctorVerifyResponse(BaseModel):
    user_id: uuid.UUID
    registry_id: str
    verified: bool
    verified_at: datetime | None
    verification_source: str | None
