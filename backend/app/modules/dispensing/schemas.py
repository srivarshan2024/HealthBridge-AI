import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class PharmacyVerifyRequest(BaseModel):
    qr_token: str = Field(min_length=4, max_length=512)


class DispensableItemResponse(BaseModel):
    id: uuid.UUID
    drug_code: str
    dose: str
    frequency: str
    total_qty: int
    remaining_qty: int


class PharmacyVerifyResponse(BaseModel):
    valid: bool
    reason: str | None = None
    prescription_id: uuid.UUID | None = None
    status: str | None = None
    valid_to: datetime | None = None
    items: list[DispensableItemResponse] = Field(default_factory=list)


class PharmacyDispenseRequest(BaseModel):
    qr_token: str = Field(min_length=4, max_length=512)
    item_id: uuid.UUID
    qty: int = Field(ge=1, le=1000)


class PharmacyDispenseResponse(BaseModel):
    ledger_id: uuid.UUID
    prescription_id: uuid.UUID
    item_id: uuid.UUID
    qty_dispensed: int
    remaining_qty: int
    prescription_status: str
    dispensed_at: datetime


class PharmacyLedgerEntry(BaseModel):
    ledger_id: uuid.UUID
    item_id: uuid.UUID
    pharmacy_id: uuid.UUID
    qty: int
    dispensed_at: datetime


class PharmacyLedgerResponse(BaseModel):
    items: list[PharmacyLedgerEntry]
