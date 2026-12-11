import asyncio
import uuid
from datetime import UTC, datetime

from fastapi import status
from prometheus_client import Counter
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.db.models import DispenseLedger, IdempotencyKey, Prescription
from app.domain.policy import Action, Actor, ResourceContext, can
from app.domain.prescription import ItemStock, PrescriptionError, PrescriptionStatus, apply_dispense
from app.integrations.key_vault import KeyVaultProtocol, canonical_prescription_bytes
from app.modules.audit.repository import AuditRepository
from app.modules.audit.service import AuditService
from app.modules.dispensing.repository import DispensingRepository
from app.modules.dispensing.schemas import (
    DispensableItemResponse,
    PharmacyDispenseRequest,
    PharmacyDispenseResponse,
    PharmacyLedgerEntry,
    PharmacyLedgerResponse,
    PharmacyVerifyResponse,
)
from app.modules.prescriptions.service import build_signing_payload

DISPENSE_EVENTS = Counter(
    "healthbridge_dispense_total",
    "Total pharmacy dispense attempts by outcome",
    ["outcome"],
)
SIGNATURE_FAILURES = Counter(
    "healthbridge_signature_failures_total",
    "Total prescription signature verification failures",
)

# In-process lock per QR token for SQLite tests (PostgreSQL uses SELECT ... FOR UPDATE)
_DISPENSE_LOCKS: dict[str, asyncio.Lock] = {}


def _get_lock(qr_token: str) -> asyncio.Lock:
    lock = _DISPENSE_LOCKS.get(qr_token)
    if lock is None:
        lock = asyncio.Lock()
        _DISPENSE_LOCKS[qr_token] = lock
    return lock


class DispensingService:
    """Business logic for 4-step pharmacy verification and transactional dispensing."""

    def __init__(
        self,
        db: AsyncSession,
        repo: DispensingRepository,
        audit: AuditService,
        vault: KeyVaultProtocol,
    ) -> None:
        self._db = db
        self._repo = repo
        self._audit = audit
        self._vault = vault

    def _check_four_rules(self, rx: Prescription | None, now: datetime) -> tuple[bool, str | None]:
        """Run the 4 required checks in exact order (Section 7.5)."""
        if rx is None or not rx.signature:
            SIGNATURE_FAILURES.inc()
            return False, "INVALID_SIGNATURE"

        # 1. Signature is valid
        msg = canonical_prescription_bytes(build_signing_payload(rx))
        if not self._vault.verify(rx.doctor_id, msg, rx.signature):
            SIGNATURE_FAILURES.inc()
            return False, "INVALID_SIGNATURE"

        # 2. Status is Active or Partly dispensed
        if rx.status not in {
            PrescriptionStatus.ACTIVE.value,
            PrescriptionStatus.PARTLY_DISPENSED.value,
        }:
            return False, f"INVALID_STATUS:{rx.status}"

        # 3. valid_to has not passed (server time only)
        vto = rx.valid_to if rx.valid_to.tzinfo is not None else rx.valid_to.replace(tzinfo=UTC)
        if now >= vto:
            return False, "PRESCRIPTION_EXPIRED"

        # 4. Remaining quantity > 0
        if not any(item.remaining_qty > 0 for item in rx.items):
            return False, "NO_REMAINING_QUANTITY"

        return True, None

    async def verify_qr(self, actor: Actor, qr_token: str) -> PharmacyVerifyResponse:
        if not can(actor, Action.PHARMACY_VERIFY, ResourceContext("prescription")):
            raise AppError(
                code="FORBIDDEN",
                message="Only pharmacists belonging to a registered pharmacy may verify",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        rx = await self._repo.get_by_qr_token(qr_token, for_update=False)
        now = datetime.now(UTC)
        ok, reason = self._check_four_rules(rx, now)
        if not ok or rx is None:
            return PharmacyVerifyResponse(valid=False, reason=reason)

        return PharmacyVerifyResponse(
            valid=True,
            prescription_id=rx.id,
            status=rx.status,
            valid_to=rx.valid_to,
            items=[
                DispensableItemResponse(
                    id=i.id,
                    drug_code=i.drug_code,
                    dose=i.dose,
                    frequency=i.frequency,
                    total_qty=i.total_qty,
                    remaining_qty=i.remaining_qty,
                )
                for i in rx.items
                if i.remaining_qty > 0
            ],
        )

    async def dispense(
        self,
        actor: Actor,
        idempotency_key: str,
        payload: PharmacyDispenseRequest,
    ) -> PharmacyDispenseResponse:
        if not can(actor, Action.PHARMACY_DISPENSE, ResourceContext("prescription")):
            raise AppError(
                code="FORBIDDEN",
                message="Only pharmacists belonging to a registered pharmacy may dispense",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        assert actor.pharmacy_id is not None

        scope = f"dispense:{actor.pharmacy_id}"
        async with _get_lock(payload.qr_token):
            # Idempotency check
            existing_idem = await self._repo.get_idempotency_record(scope, idempotency_key)
            if existing_idem is not None:
                return PharmacyDispenseResponse.model_validate(existing_idem.response_body)

            rx = await self._repo.get_by_qr_token(payload.qr_token, for_update=True)
            now = datetime.now(UTC)
            ok, reason = self._check_four_rules(rx, now)
            if not ok or rx is None:
                DISPENSE_EVENTS.labels(outcome=reason or "rejected").inc()
                raise AppError(
                    code="DISPENSE_REJECTED",
                    message=f"Prescription cannot be dispensed: {reason}",
                    status_code=status.HTTP_409_CONFLICT,
                )

            locked_item = await self._repo.lock_item(payload.item_id)
            if locked_item is None or locked_item.prescription_id != rx.id:
                DISPENSE_EVENTS.labels(outcome="item_not_found").inc()
                raise AppError(
                    code="ITEM_NOT_FOUND",
                    message="Prescription item not found",
                    status_code=status.HTTP_404_NOT_FOUND,
                )

            vto = rx.valid_to if rx.valid_to.tzinfo is not None else rx.valid_to.replace(tzinfo=UTC)
            stock_items = [
                ItemStock(
                    item_id=i.id,
                    total_qty=i.total_qty,
                    remaining_qty=locked_item.remaining_qty
                    if i.id == locked_item.id
                    else i.remaining_qty,
                )
                for i in rx.items
            ]
            try:
                next_status = apply_dispense(
                    PrescriptionStatus(rx.status),
                    stock_items,
                    locked_item.id,
                    payload.qty,
                    now,
                    vto,
                )
            except PrescriptionError as exc:
                DISPENSE_EVENTS.labels(outcome="insufficient_qty").inc()
                raise AppError(
                    code="INSUFFICIENT_REMAINING_QTY",
                    message=str(exc),
                    status_code=status.HTTP_409_CONFLICT,
                ) from exc

            locked_item.remaining_qty -= payload.qty
            rx.status = next_status.value
            ledger_id = uuid.uuid4()
            ledger = DispenseLedger(
                id=ledger_id,
                item_id=locked_item.id,
                pharmacy_id=actor.pharmacy_id,
                qty=payload.qty,
                dispensed_at=now,
            )
            response = PharmacyDispenseResponse(
                ledger_id=ledger_id,
                prescription_id=rx.id,
                item_id=locked_item.id,
                qty_dispensed=payload.qty,
                remaining_qty=locked_item.remaining_qty,
                prescription_status=rx.status,
                dispensed_at=now,
            )
            self._db.add(ledger)
            self._db.add(
                IdempotencyKey(
                    scope=scope,
                    key=idempotency_key,
                    response_status=200,
                    response_body=response.model_dump(mode="json"),
                )
            )
            await self._db.commit()

            DISPENSE_EVENTS.labels(outcome="success").inc()
            await AuditRepository(self._db).append_entry(
                actor.user_id,
                "pharmacy.dispensed",
                f"prescription:{rx.id}:item:{locked_item.id}:qty:{payload.qty}",
            )
            return response

    async def get_local_ledger(self, actor: Actor) -> PharmacyLedgerResponse:
        if actor.pharmacy_id is None or not can(
            actor, Action.PHARMACY_VERIFY, ResourceContext("prescription")
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Only registered pharmacists may view pharmacy ledger",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        rows = await self._repo.list_pharmacy_ledger(actor.pharmacy_id)
        return PharmacyLedgerResponse(
            items=[
                PharmacyLedgerEntry(
                    ledger_id=r.id,
                    item_id=r.item_id,
                    pharmacy_id=r.pharmacy_id,
                    qty=r.qty,
                    dispensed_at=r.dispensed_at,
                )
                for r in rows
            ]
        )
