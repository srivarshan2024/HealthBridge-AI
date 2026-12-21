import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import status

from app.core.errors import AppError
from app.db.models import Notification, Prescription, PrescriptionExtension, PrescriptionItem
from app.domain.policy import Action, Actor, ResourceContext, can
from app.domain.prescription import (
    PrescriptionError,
    PrescriptionStatus,
    compute_total_qty,
    transition_prescription,
)
from app.integrations.key_vault import KeyVaultProtocol, canonical_prescription_bytes
from app.modules.audit.service import AuditService
from app.modules.prescriptions.repository import PrescriptionRepository
from app.modules.prescriptions.schemas import (
    DoctorPublicKeyResponse,
    PrescriptionCreateRequest,
    PrescriptionExtendRequest,
    PrescriptionItemResponse,
    PrescriptionListResponse,
    PrescriptionResponse,
)

MAX_PRESCRIPTION_EXTENSIONS = 3


def build_signing_payload(rx: Prescription) -> dict[str, Any]:
    """Canonical signing payload for Ed25519 prescription signatures."""
    vfrom = rx.valid_from.replace(tzinfo=UTC) if rx.valid_from.tzinfo is None else rx.valid_from
    vto = rx.valid_to.replace(tzinfo=UTC) if rx.valid_to.tzinfo is None else rx.valid_to
    return {
        "id": str(rx.id),
        "patient_id": str(rx.patient_id),
        "doctor_id": str(rx.doctor_id),
        "valid_from": vfrom.astimezone(UTC).isoformat(),
        "valid_to": vto.astimezone(UTC).isoformat(),
        "nonce": rx.nonce or "",
        "items": sorted(
            [
                {
                    "id": str(i.id),
                    "drug_code": i.drug_code,
                    "dose": i.dose,
                    "frequency": i.frequency,
                    "total_qty": i.total_qty,
                }
                for i in rx.items
            ],
            key=lambda x: x["id"],
        ),
    }


def _to_response(rx: Prescription) -> PrescriptionResponse:
    return PrescriptionResponse(
        id=rx.id,
        patient_id=rx.patient_id,
        doctor_id=rx.doctor_id,
        valid_from=rx.valid_from,
        valid_to=rx.valid_to,
        status=rx.status,
        course_type=rx.course_type,
        signature=rx.signature,
        qr_token=rx.qr_token,
        items=[
            PrescriptionItemResponse(
                id=i.id,
                drug_code=i.drug_code,
                dose=i.dose,
                frequency=i.frequency,
                total_qty=i.total_qty,
                remaining_qty=i.remaining_qty,
                refills_allowed=i.refills_allowed,
                refills_used=i.refills_used,
                taper_required=i.taper_required,
            )
            for i in rx.items
        ],
    )


class PrescriptionService:
    """Business logic for prescription creation, Ed25519 signing, QR, revocation, and extension."""

    def __init__(
        self,
        repo: PrescriptionRepository,
        audit: AuditService,
        vault: KeyVaultProtocol,
    ) -> None:
        self._repo = repo
        self._audit = audit
        self._vault = vault

    async def create_draft(
        self, actor: Actor, payload: PrescriptionCreateRequest
    ) -> PrescriptionResponse:
        if not can(
            actor,
            Action.PRESCRIPTION_CREATE,
            ResourceContext("prescription", patient_id=payload.patient_id),
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Only verified doctors with MFA may create prescriptions",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        patient = await self._repo.get_patient(payload.patient_id)
        if patient is None:
            raise AppError(
                code="PATIENT_NOT_FOUND",
                message="Target patient not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        codes = [item.drug_code for item in payload.items]
        formulary = await self._repo.get_formulary_drugs(codes)
        missing = [c for c in codes if c not in formulary]
        if missing:
            raise AppError(
                code="INVALID_DRUG_CODE",
                message=f"Unknown formulary drug code(s): {', '.join(missing)}",
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            )

        patient_allergies = {a.strip().lower() for a in patient.allergies}
        max_days = 1
        now = datetime.now(UTC)
        rx_items: list[PrescriptionItem] = []

        for item_in in payload.items:
            drug = formulary[item_in.drug_code]
            conflicts = patient_allergies.intersection(
                t.strip().lower() for t in drug.contraindication_tags
            )
            if conflicts:
                raise AppError(
                    code="ALLERGY_CONFLICT",
                    message=(
                        f"Patient allergy conflict for {drug.drug_code}: "
                        f"{', '.join(sorted(conflicts))}"
                    ),
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                )
            if item_in.days > drug.max_days:
                raise AppError(
                    code="DURATION_EXCEEDS_MAX",
                    message=f"{drug.drug_code} max duration is {drug.max_days} days",
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                )

            max_days = max(max_days, item_in.days)
            total_qty = compute_total_qty(item_in.frequency, item_in.days)
            refills = 0 if payload.course_type == "short_course" else item_in.refills_allowed
            rx_items.append(
                PrescriptionItem(
                    drug_code=drug.drug_code,
                    dose=item_in.dose,
                    frequency=item_in.frequency.upper(),
                    total_qty=total_qty,
                    remaining_qty=total_qty,
                    refills_allowed=refills,
                    refills_used=0,
                    taper_required=drug.taper_required,
                )
            )

        rx = Prescription(
            patient_id=payload.patient_id,
            doctor_id=actor.user_id,
            valid_from=now,
            valid_to=now + timedelta(days=max_days),
            status=PrescriptionStatus.DRAFT.value,
            course_type=payload.course_type,
            items=rx_items,
        )
        created = await self._repo.create_prescription(rx)
        await self._audit.record(
            actor.user_id,
            "prescription.created",
            f"prescription:{created.id}:patient:{created.patient_id}",
        )
        return _to_response(created)

    async def sign_prescription(
        self, actor: Actor, prescription_id: uuid.UUID
    ) -> PrescriptionResponse:
        rx = await self._repo.get_prescription(prescription_id)
        if rx is None:
            raise AppError(
                code="PRESCRIPTION_NOT_FOUND",
                message="Prescription not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        if (
            not can(
                actor,
                Action.PRESCRIPTION_SIGN,
                ResourceContext("prescription", doctor_id=rx.doctor_id),
            )
            or rx.doctor_id != actor.user_id
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Only the authoring verified doctor may sign this prescription",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        try:
            next_state = transition_prescription(
                PrescriptionStatus(rx.status), PrescriptionStatus.ACTIVE
            )
        except PrescriptionError as exc:
            raise AppError(
                code="INVALID_PRESCRIPTION_TRANSITION",
                message=str(exc),
                status_code=status.HTTP_409_CONFLICT,
            ) from exc

        rx.status = next_state.value
        rx.nonce = secrets.token_hex(16)
        msg = canonical_prescription_bytes(build_signing_payload(rx))
        rx.signature = self._vault.sign(actor.user_id, msg)
        rx.qr_token = f"hbqr_{rx.id.hex}_{secrets.token_urlsafe(16)}"

        doc = await self._repo.get_doctor(actor.user_id)
        if doc is not None:
            doc.public_key_pem = self._vault.get_or_create_public_key_pem(actor.user_id)

        await self._repo.add_notification(
            Notification(
                user_id=rx.patient_id,
                channel="push",
                event_type="prescription_issued",
                title="New Prescription Issued",
                body="Your doctor signed a new prescription. QR code is ready.",
                delivery_status="sent",
            )
        )
        await self._repo.save()
        await self._audit.record(
            actor.user_id,
            "prescription.signed",
            f"prescription:{rx.id}:patient:{rx.patient_id}",
        )
        return _to_response(rx)

    async def revoke_prescription(
        self, actor: Actor, prescription_id: uuid.UUID
    ) -> PrescriptionResponse:
        rx = await self._repo.get_prescription(prescription_id)
        if rx is None:
            raise AppError(
                code="PRESCRIPTION_NOT_FOUND",
                message="Prescription not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        if not can(
            actor,
            Action.PRESCRIPTION_REVOKE,
            ResourceContext("prescription", doctor_id=rx.doctor_id),
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Only the authoring verified doctor may revoke this prescription",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        try:
            next_state = transition_prescription(
                PrescriptionStatus(rx.status), PrescriptionStatus.REVOKED
            )
        except PrescriptionError as exc:
            raise AppError(
                code="INVALID_PRESCRIPTION_TRANSITION",
                message=str(exc),
                status_code=status.HTTP_409_CONFLICT,
            ) from exc

        rx.status = next_state.value
        await self._repo.save()
        await self._audit.record(
            actor.user_id,
            "prescription.revoked",
            f"prescription:{rx.id}:patient:{rx.patient_id}",
        )
        return _to_response(rx)

    async def extend_prescription(
        self,
        actor: Actor,
        prescription_id: uuid.UUID,
        payload: PrescriptionExtendRequest,
    ) -> PrescriptionResponse:
        rx = await self._repo.get_prescription(prescription_id)
        if rx is None:
            raise AppError(
                code="PRESCRIPTION_NOT_FOUND",
                message="Prescription not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        if not can(
            actor,
            Action.PRESCRIPTION_EXTEND,
            ResourceContext("prescription", doctor_id=rx.doctor_id),
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Only the authoring verified doctor may extend this prescription",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        appt = await self._repo.get_online_appointment(
            payload.appointment_id, rx.patient_id, actor.user_id
        )
        if appt is None:
            raise AppError(
                code="ONLINE_CONSULTATION_REQUIRED",
                message="Extending a prescription requires a matching online consultation",
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            )

        if await self._repo.count_extensions(rx.id) >= MAX_PRESCRIPTION_EXTENSIONS:
            raise AppError(
                code="EXTENSION_LIMIT_REACHED",
                message="Maximum number of course extensions reached",
                status_code=status.HTTP_409_CONFLICT,
            )

        if rx.status == PrescriptionStatus.NEEDS_DOCTOR_REVIEW.value:
            rx.status = transition_prescription(
                PrescriptionStatus.NEEDS_DOCTOR_REVIEW, PrescriptionStatus.ACTIVE
            ).value
        elif rx.status not in {
            PrescriptionStatus.ACTIVE.value,
            PrescriptionStatus.PARTLY_DISPENSED.value,
        }:
            raise AppError(
                code="INVALID_PRESCRIPTION_TRANSITION",
                message=f"Cannot extend prescription in status {rx.status}",
                status_code=status.HTTP_409_CONFLICT,
            )

        prev_to = rx.valid_to
        base = prev_to if prev_to.tzinfo is not None else prev_to.replace(tzinfo=UTC)
        new_to = max(base, datetime.now(UTC)) + timedelta(days=payload.extra_days)
        rx.valid_to = new_to
        rx.nonce = secrets.token_hex(16)
        rx.signature = self._vault.sign(
            actor.user_id, canonical_prescription_bytes(build_signing_payload(rx))
        )

        await self._repo.add_extension(
            PrescriptionExtension(
                prescription_id=rx.id,
                appointment_id=appt.id,
                doctor_id=actor.user_id,
                previous_valid_to=prev_to,
                new_valid_to=new_to,
                reason=payload.reason,
            )
        )
        await self._repo.save()
        await self._audit.record(
            actor.user_id,
            "prescription.extended",
            f"prescription:{rx.id}:patient:{rx.patient_id}",
        )
        return _to_response(rx)

    async def list_my_prescriptions(self, actor: Actor) -> PrescriptionListResponse:
        rows = await self._repo.list_for_actor(actor.user_id)
        return PrescriptionListResponse(items=[_to_response(r) for r in rows])

    async def get_doctor_public_key(self, doctor_id: uuid.UUID) -> DoctorPublicKeyResponse:
        doc = await self._repo.get_doctor(doctor_id)
        if doc is None:
            raise AppError(
                code="DOCTOR_NOT_FOUND",
                message="Doctor not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        pem = doc.public_key_pem or self._vault.get_or_create_public_key_pem(doctor_id)
        return DoctorPublicKeyResponse(doctor_id=doctor_id, public_key_pem=pem)
