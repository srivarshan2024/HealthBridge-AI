import uuid
from datetime import UTC, datetime, timedelta

import pytest
from app.domain.prescription import (
    ItemStock,
    PrescriptionError,
    PrescriptionStatus,
    apply_dispense,
    compute_total_qty,
    transition_prescription,
)
from hypothesis import given
from hypothesis import strategies as st


@given(
    total_qty=st.integers(min_value=1, max_value=100),
    requests=st.lists(st.integers(min_value=-5, max_value=40), min_size=1, max_size=30),
)
def test_property_dispense_ledger_and_non_negative_invariants(
    total_qty: int, requests: list[int]
) -> None:
    item_id = uuid.uuid4()
    items = [ItemStock(item_id=item_id, total_qty=total_qty, remaining_qty=total_qty)]
    status = PrescriptionStatus.ACTIVE
    now = datetime.now(UTC)
    valid_to = now + timedelta(days=5)
    ledger_sum = 0

    for qty in requests:
        if status == PrescriptionStatus.COMPLETED:
            with pytest.raises(PrescriptionError):
                apply_dispense(status, items, item_id, qty, now, valid_to)
            continue

        if qty <= 0 or qty > items[0].remaining_qty:
            with pytest.raises(PrescriptionError):
                apply_dispense(status, items, item_id, qty, now, valid_to)
        else:
            status = apply_dispense(status, items, item_id, qty, now, valid_to)
            ledger_sum += qty

        assert items[0].remaining_qty >= 0
        assert items[0].remaining_qty <= items[0].total_qty
        assert ledger_sum == items[0].total_qty - items[0].remaining_qty


@given(
    terminal_state=st.sampled_from(
        [PrescriptionStatus.EXPIRED, PrescriptionStatus.REVOKED, PrescriptionStatus.COMPLETED]
    ),
    qty=st.integers(min_value=1, max_value=10),
)
def test_property_terminal_states_never_dispense(
    terminal_state: PrescriptionStatus, qty: int
) -> None:
    item_id = uuid.uuid4()
    items = [ItemStock(item_id=item_id, total_qty=10, remaining_qty=5)]
    now = datetime.now(UTC)
    with pytest.raises(PrescriptionError):
        apply_dispense(terminal_state, items, item_id, qty, now, now + timedelta(days=1))


def test_prescription_domain_edge_cases() -> None:
    assert compute_total_qty("TDS", 5) == 15
    with pytest.raises(PrescriptionError):
        compute_total_qty("OD", 0)
    with pytest.raises(PrescriptionError):
        transition_prescription(PrescriptionStatus.EXPIRED, PrescriptionStatus.ACTIVE)

    item_id = uuid.uuid4()
    items = [ItemStock(item_id=item_id, total_qty=5, remaining_qty=5)]
    now = datetime.now(UTC)
    with pytest.raises(PrescriptionError, match="expired"):
        apply_dispense(
            PrescriptionStatus.ACTIVE, items, item_id, 1, now, now - timedelta(seconds=1)
        )
    with pytest.raises(PrescriptionError, match="does not belong"):
        apply_dispense(
            PrescriptionStatus.ACTIVE, items, uuid.uuid4(), 1, now, now + timedelta(days=1)
        )
