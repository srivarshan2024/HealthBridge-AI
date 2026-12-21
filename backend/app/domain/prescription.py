import uuid
from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum


class PrescriptionStatus(StrEnum):
    DRAFT = "draft"
    ACTIVE = "active"
    PARTLY_DISPENSED = "partly_dispensed"
    COMPLETED = "completed"
    EXPIRED = "expired"
    REVOKED = "revoked"
    NEEDS_DOCTOR_REVIEW = "needs_doctor_review"


class PrescriptionError(ValueError):
    """Domain error for illegal prescription transitions or dispense operations."""


_ALLOWED_TRANSITIONS: dict[PrescriptionStatus, frozenset[PrescriptionStatus]] = {
    PrescriptionStatus.DRAFT: frozenset({PrescriptionStatus.ACTIVE, PrescriptionStatus.REVOKED}),
    PrescriptionStatus.ACTIVE: frozenset(
        {
            PrescriptionStatus.PARTLY_DISPENSED,
            PrescriptionStatus.COMPLETED,
            PrescriptionStatus.EXPIRED,
            PrescriptionStatus.REVOKED,
            PrescriptionStatus.NEEDS_DOCTOR_REVIEW,
        }
    ),
    PrescriptionStatus.PARTLY_DISPENSED: frozenset(
        {
            PrescriptionStatus.PARTLY_DISPENSED,
            PrescriptionStatus.COMPLETED,
            PrescriptionStatus.EXPIRED,
            PrescriptionStatus.REVOKED,
            PrescriptionStatus.NEEDS_DOCTOR_REVIEW,
        }
    ),
    PrescriptionStatus.NEEDS_DOCTOR_REVIEW: frozenset(
        {PrescriptionStatus.ACTIVE, PrescriptionStatus.REVOKED}
    ),
    PrescriptionStatus.COMPLETED: frozenset(),
    PrescriptionStatus.EXPIRED: frozenset(),
    PrescriptionStatus.REVOKED: frozenset(),
}

_FREQUENCY_PER_DAY: dict[str, int] = {
    "OD": 1,
    "BD": 2,
    "TDS": 3,
    "QID": 4,
    "HS": 1,
}


def compute_total_qty(frequency: str, days: int) -> int:
    """Compute server-side total quantity from frequency code and days."""
    if days <= 0:
        raise PrescriptionError("Days must be positive")
    per_day = _FREQUENCY_PER_DAY.get(frequency.strip().upper(), 1)
    return per_day * days


def transition_prescription(
    current: PrescriptionStatus, target: PrescriptionStatus
) -> PrescriptionStatus:
    """Validate and return next prescription status."""
    allowed = _ALLOWED_TRANSITIONS.get(current, frozenset())
    if target not in allowed:
        raise PrescriptionError(
            f"Illegal prescription transition from {current.value} to {target.value}"
        )
    return target


@dataclass
class ItemStock:
    """Pure domain representation of a prescription item's stock."""

    item_id: uuid.UUID
    total_qty: int
    remaining_qty: int


def apply_dispense(
    status: PrescriptionStatus,
    items: list[ItemStock],
    target_item_id: uuid.UUID,
    qty: int,
    now: datetime,
    valid_to: datetime,
) -> PrescriptionStatus:
    """Pure domain transition for dispensing a quantity from a prescription item."""
    if status not in {PrescriptionStatus.ACTIVE, PrescriptionStatus.PARTLY_DISPENSED}:
        raise PrescriptionError(f"Cannot dispense prescription in status {status.value}")
    if now >= valid_to:
        raise PrescriptionError("Prescription has expired")
    if qty <= 0:
        raise PrescriptionError("Dispense quantity must be positive")

    target: ItemStock | None = None
    for item in items:
        if item.item_id == target_item_id:
            target = item
            break
    if target is None:
        raise PrescriptionError("Item does not belong to this prescription")
    if qty > target.remaining_qty:
        raise PrescriptionError("Requested quantity exceeds remaining quantity")

    target.remaining_qty -= qty
    all_done = all(i.remaining_qty == 0 for i in items)
    next_state = PrescriptionStatus.COMPLETED if all_done else PrescriptionStatus.PARTLY_DISPENSED
    return transition_prescription(status, next_state)
