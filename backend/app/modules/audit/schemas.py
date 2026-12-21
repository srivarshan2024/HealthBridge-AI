import uuid
from datetime import datetime

from pydantic import BaseModel


class AuditVerifyResponse(BaseModel):
    valid: bool
    total_entries: int
    broken_entry_id: uuid.UUID | None = None


class AccessHistoryItem(BaseModel):
    audit_id: uuid.UUID
    actor_id: uuid.UUID
    actor_name: str
    hospital_name: str | None
    action: str
    resource: str
    at: datetime


class AccessHistoryResponse(BaseModel):
    items: list[AccessHistoryItem]
