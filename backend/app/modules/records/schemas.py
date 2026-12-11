import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class RecordCreateRequest(BaseModel):
    patient_id: uuid.UUID
    fhir_resource: dict[str, Any]


class RecordItemResponse(BaseModel):
    id: uuid.UUID | None = None
    patient_id: uuid.UUID
    hospital_id: uuid.UUID | None = None
    type: str
    status: str
    source: str  # "platform" | "external_hospital"
    fhir_resource: dict[str, Any]
    created_at: datetime | None = None


class RecordListResponse(BaseModel):
    items: list[RecordItemResponse]


class PresignedUploadRequest(BaseModel):
    filename: str = Field(min_length=3, max_length=255)
    content_type: str = Field(min_length=3, max_length=128)
    size_bytes: int = Field(ge=1, le=10 * 1024 * 1024)


class PresignedUploadResponse(BaseModel):
    object_key: str
    upload_url: str
    expires_in_seconds: int = 300


class OCRIngestRequest(BaseModel):
    patient_id: uuid.UUID
    object_key: str = Field(min_length=3, max_length=512)
