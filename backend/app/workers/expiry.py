from datetime import UTC, datetime

from prometheus_client import Counter
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models import Consent, Notification, Prescription
from app.domain.consent import ConsentStatus, transition_consent
from app.domain.prescription import PrescriptionStatus, transition_prescription
from app.integrations.hospital_adapter import RecordCache, get_record_cache

EXPIRED_PRESCRIPTIONS = Counter(
    "healthbridge_expired_prescriptions_total",
    "Total prescriptions expired or moved to review by the expiry worker",
    ["outcome"],
)


async def run_expiry_sweep(
    db: AsyncSession,
    cache: RecordCache | None = None,
    now: datetime | None = None,
) -> dict[str, int]:
    """Idempotent sweep expiring past-due prescriptions & consents (advisory-lock guarded)."""
    bind = db.get_bind()
    if bind is not None and bind.dialect.name == "postgresql":
        acquired = await db.scalar(text("SELECT pg_try_advisory_lock(554433221)"))
        if not acquired:
            return {"skipped_lock_held": 1}

    current_time = (now or datetime.now(UTC)).astimezone(UTC)
    record_cache = cache or get_record_cache()

    expired_rx_count = 0
    taper_review_count = 0
    expired_consent_count = 0

    try:
        due_rx = (
            await db.scalars(
                select(Prescription)
                .options(selectinload(Prescription.items))
                .where(
                    Prescription.status.in_(
                        [
                            PrescriptionStatus.ACTIVE.value,
                            PrescriptionStatus.PARTLY_DISPENSED.value,
                        ]
                    ),
                    Prescription.valid_to <= current_time,
                )
            )
        ).all()

        for rx in due_rx:
            has_taper = any(item.taper_required for item in rx.items)
            current_status = PrescriptionStatus(rx.status)
            if has_taper:
                rx.status = transition_prescription(
                    current_status, PrescriptionStatus.NEEDS_DOCTOR_REVIEW
                ).value
                taper_review_count += 1
                EXPIRED_PRESCRIPTIONS.labels(outcome="needs_doctor_review").inc()
                db.add_all(
                    [
                        Notification(
                            user_id=rx.patient_id,
                            channel="push",
                            event_type="taper_review_needed",
                            title="Tapering Medication Needs Doctor Review",
                            body=(
                                "Your tapering prescription reached its end date; "
                                "please contact your doctor."
                            ),
                            delivery_status="sent",
                        ),
                        Notification(
                            user_id=rx.doctor_id,
                            channel="push",
                            event_type="taper_review_needed",
                            title="Patient Taper Review Required",
                            body=f"Prescription {rx.id} requires tapering review.",
                            delivery_status="sent",
                        ),
                    ]
                )
            else:
                rx.status = transition_prescription(
                    current_status, PrescriptionStatus.EXPIRED
                ).value
                expired_rx_count += 1
                EXPIRED_PRESCRIPTIONS.labels(outcome="expired").inc()

        due_consents = (
            await db.scalars(
                select(Consent).where(
                    Consent.status == ConsentStatus.APPROVED.value,
                    Consent.valid_to <= current_time,
                )
            )
        ).all()
        for consent in due_consents:
            consent.status = transition_consent(ConsentStatus.APPROVED, ConsentStatus.EXPIRED).value
            await record_cache.invalidate(consent.patient_id, consent.requester_id)
            expired_consent_count += 1

        await db.commit()
    finally:
        if bind is not None and bind.dialect.name == "postgresql":
            await db.execute(text("SELECT pg_advisory_unlock(554433221)"))

    return {
        "expired_prescriptions": expired_rx_count,
        "taper_reviews": taper_review_count,
        "expired_consents": expired_consent_count,
    }
