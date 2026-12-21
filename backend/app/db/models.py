import uuid
from datetime import UTC, date, datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    TypeDecorator,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.engine import Dialect
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from app.core.config import get_settings
from app.core.crypto import EnvelopeCipher
from app.db.session import Base, TimestampMixin

# Portable JSON type: JSONB on PostgreSQL, JSON on SQLite
PortableJSON = JSON().with_variant(JSONB(), "postgresql")
PortableUUID = Uuid(as_uuid=True)


def _get_cipher() -> EnvelopeCipher:
    settings = get_settings()
    return EnvelopeCipher(
        key_id=settings.ENCRYPTION_KEY_ID,
        master_key_b64=settings.ENCRYPTION_MASTER_KEY,
    )


class EncryptedText(TypeDecorator[str]):
    """Application-level AES-256-GCM encrypted text column."""

    impl = Text
    cache_ok = True

    def process_bind_param(self, value: str | None, dialect: Dialect) -> str | None:
        if value is None:
            return None
        return _get_cipher().encrypt_str(value)

    def process_result_value(self, value: str | None, dialect: Dialect) -> str | None:
        if value is None:
            return None
        return _get_cipher().decrypt_str(value)


class EncryptedJSON(TypeDecorator[Any]):
    """Application-level AES-256-GCM encrypted JSON column."""

    impl = Text
    cache_ok = True

    def process_bind_param(self, value: Any, dialect: Dialect) -> str | None:
        if value is None:
            return None
        return _get_cipher().encrypt_json(value)

    def process_result_value(self, value: str | None, dialect: Dialect) -> Any:
        if value is None:
            return None
        return _get_cipher().decrypt_json(value)


# ---------------------------------------------------------------------------
# Support tables (Section 5.1)
# ---------------------------------------------------------------------------


class Hospital(Base, TimestampMixin):
    __tablename__ = "hospitals"

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    city: Mapped[str] = mapped_column(String(120), nullable=False)
    adapter_type: Mapped[str] = mapped_column(String(64), default="mock", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class Pharmacy(Base, TimestampMixin):
    __tablename__ = "pharmacies"

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    license_number: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    city: Mapped[str] = mapped_column(String(120), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class FormularyDrug(Base, TimestampMixin):
    __tablename__ = "formulary_drugs"

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    drug_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    generic_name: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)  # antibiotic, long_term, etc
    default_course_type: Mapped[str] = mapped_column(
        String(32), nullable=False
    )  # short_course | long_term
    taper_required: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    max_days: Mapped[int] = mapped_column(Integer, default=90, nullable=False)
    contraindication_tags: Mapped[list[str]] = mapped_column(
        PortableJSON, default=list, nullable=False
    )


# ---------------------------------------------------------------------------
# Core tables (Section 5)
# ---------------------------------------------------------------------------


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    role: Mapped[str] = mapped_column(
        String(32), nullable=False
    )  # patient | doctor | pharmacist | admin
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    email: Mapped[str | None] = mapped_column(String(254), unique=True, nullable=True, index=True)
    password_hash: Mapped[str | None] = mapped_column(String(256), nullable=True)
    totp_secret: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    phone: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    abha_number_hash: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True)
    abha_masked: Mapped[str | None] = mapped_column(String(32), nullable=True)
    keycloak_sub: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    aadhaar_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    status: Mapped[str] = mapped_column(
        String(32), default="active", nullable=False
    )  # active | suspended | deleted
    pharmacy_id: Mapped[uuid.UUID | None] = mapped_column(
        PortableUUID, ForeignKey("pharmacies.id"), nullable=True
    )

    doctor_profile: Mapped["Doctor | None"] = relationship(back_populates="user", uselist=False)
    patient_profile: Mapped["Patient | None"] = relationship(back_populates="user", uselist=False)


class Doctor(Base, TimestampMixin):
    __tablename__ = "doctors"

    user_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    registry_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    hospital_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("hospitals.id"), nullable=False
    )
    specialty: Mapped[str] = mapped_column(String(120), nullable=False)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    verification_source: Mapped[str | None] = mapped_column(String(64), nullable=True)
    public_key_pem: Mapped[str | None] = mapped_column(Text, nullable=True)

    user: Mapped["User"] = relationship(back_populates="doctor_profile")
    hospital: Mapped["Hospital"] = relationship()


class Patient(Base, TimestampMixin):
    __tablename__ = "patients"

    user_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    date_of_birth: Mapped[date] = mapped_column(Date, nullable=False)
    blood_group: Mapped[str | None] = mapped_column(String(16), nullable=True)
    conditions: Mapped[list[str]] = mapped_column(PortableJSON, default=list, nullable=False)
    allergies: Mapped[list[str]] = mapped_column(PortableJSON, default=list, nullable=False)

    user: Mapped["User"] = relationship(back_populates="patient_profile")


class Consent(Base, TimestampMixin):
    __tablename__ = "consents"
    __table_args__ = (
        CheckConstraint("valid_to >= valid_from", name="ck_consents_valid_range"),
        Index(
            "ix_consents_lookup",
            "patient_id",
            "requester_id",
            "status",
            "valid_to",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id"), nullable=False
    )
    requester_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id"), nullable=False
    )
    scope: Mapped[str] = mapped_column(String(256), nullable=False)
    valid_from: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    valid_to: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(
        String(32), default="pending", nullable=False
    )  # pending | approved | denied | revoked | expired
    purpose: Mapped[str] = mapped_column(String(256), nullable=False)


class Record(Base, TimestampMixin):
    __tablename__ = "records"
    __table_args__ = (Index("ix_records_patient_hosp_type", "patient_id", "hospital_id", "type"),)

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id"), nullable=False
    )
    hospital_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("hospitals.id"), nullable=False
    )
    type: Mapped[str] = mapped_column(String(64), nullable=False)  # FHIR resourceType
    fhir_resource: Mapped[dict[str, Any]] = mapped_column(EncryptedJSON, nullable=False)
    created_by: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id"), nullable=False
    )
    status: Mapped[str] = mapped_column(
        String(32), default="final", nullable=False
    )  # final | pending_review
    object_key: Mapped[str | None] = mapped_column(String(512), nullable=True)


class Prescription(Base, TimestampMixin):
    __tablename__ = "prescriptions"
    __table_args__ = (
        CheckConstraint("valid_to >= valid_from", name="ck_prescriptions_valid_range"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id"), nullable=False, index=True
    )
    doctor_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id"), nullable=False, index=True
    )
    valid_from: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    valid_to: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(
        String(32), default="draft", nullable=False
    )  # draft | active | partly_dispensed | completed | expired | revoked | needs_doctor_review
    signature: Mapped[str | None] = mapped_column(Text, nullable=True)
    qr_token: Mapped[str | None] = mapped_column(String(512), unique=True, nullable=True)
    course_type: Mapped[str] = mapped_column(
        String(32), default="short_course", nullable=False
    )  # short_course | long_term
    nonce: Mapped[str | None] = mapped_column(String(64), nullable=True)

    items: Mapped[list["PrescriptionItem"]] = relationship(
        back_populates="prescription", cascade="all, delete-orphan"
    )


class PrescriptionItem(Base, TimestampMixin):
    __tablename__ = "prescription_items"
    __table_args__ = (
        CheckConstraint(
            "remaining_qty >= 0 AND remaining_qty <= total_qty",
            name="ck_prescription_items_qty_bounds",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    prescription_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("prescriptions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    drug_code: Mapped[str] = mapped_column(String(64), nullable=False)
    dose: Mapped[str] = mapped_column(String(64), nullable=False)
    frequency: Mapped[str] = mapped_column(String(64), nullable=False)
    total_qty: Mapped[int] = mapped_column(Integer, nullable=False)
    remaining_qty: Mapped[int] = mapped_column(Integer, nullable=False)
    refills_allowed: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    refills_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    taper_required: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    prescription: Mapped["Prescription"] = relationship(back_populates="items")


class DispenseLedger(Base):
    """Append-only pharmacy dispensing ledger."""

    __tablename__ = "dispense_ledger"
    __table_args__ = (CheckConstraint("qty > 0", name="ck_dispense_ledger_positive_qty"),)

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    item_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("prescription_items.id"), nullable=False, index=True
    )
    pharmacy_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("pharmacies.id"), nullable=False, index=True
    )
    qty: Mapped[int] = mapped_column(Integer, nullable=False)
    dispensed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), server_default=func.now()
    )


class Appointment(Base, TimestampMixin):
    __tablename__ = "appointments"
    __table_args__ = (UniqueConstraint("doctor_id", "slot", name="uq_appointments_doctor_slot"),)

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id"), nullable=False, index=True
    )
    doctor_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id"), nullable=False, index=True
    )
    slot: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(
        String(32), default="booked", nullable=False
    )  # booked | completed | cancelled | rescheduled
    appointment_type: Mapped[str] = mapped_column(
        String(32), default="in_person", nullable=False
    )  # in_person | online


class Checkin(Base, TimestampMixin):
    __tablename__ = "checkins"
    __table_args__ = (UniqueConstraint("patient_id", "date", name="uq_checkins_patient_date"),)

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id"), nullable=False, index=True
    )
    date: Mapped[date] = mapped_column(Date, nullable=False)
    answers: Mapped[dict[str, Any]] = mapped_column(EncryptedJSON, nullable=False)


class AuditLog(Base):
    """Append-only tamper-evident hash-chained audit log."""

    __tablename__ = "audit_log"

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    actor_id: Mapped[uuid.UUID] = mapped_column(PortableUUID, nullable=False, index=True)
    action: Mapped[str] = mapped_column(String(128), nullable=False)
    resource: Mapped[str] = mapped_column(String(256), nullable=False)
    prev_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), server_default=func.now()
    )


# ---------------------------------------------------------------------------
# Additional allowed support tables (Section 5.1)
# ---------------------------------------------------------------------------


class EmergencyOverride(Base, TimestampMixin):
    __tablename__ = "emergency_overrides"

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    doctor_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id"), nullable=False, index=True
    )
    patient_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id"), nullable=False, index=True
    )
    reason_code: Mapped[str] = mapped_column(String(64), nullable=False)
    justification: Mapped[str] = mapped_column(Text, nullable=False)
    valid_until: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(PortableUUID, nullable=True)
    review_status: Mapped[str] = mapped_column(String(32), default="pending", nullable=False)


class Notification(Base, TimestampMixin):
    __tablename__ = "notifications"

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id"), nullable=False, index=True
    )
    channel: Mapped[str] = mapped_column(String(32), nullable=False)  # push | sms | in_app
    event_type: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    delivery_status: Mapped[str] = mapped_column(String(32), default="sent", nullable=False)


class AIConversation(Base, TimestampMixin):
    __tablename__ = "ai_conversations"

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id"), nullable=False, index=True
    )


class AIMessage(Base, TimestampMixin):
    __tablename__ = "ai_messages"

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    conversation_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("ai_conversations.id", ondelete="CASCADE"), nullable=False
    )
    user_input: Mapped[str] = mapped_column(Text, nullable=False)
    flags_raised: Mapped[list[str]] = mapped_column(PortableJSON, default=list, nullable=False)
    assistant_output: Mapped[str] = mapped_column(Text, nullable=False)
    guard_result: Mapped[str] = mapped_column(
        String(32), nullable=False
    )  # allowed | blocked_input | blocked_output | emergency


class PrescriptionExtension(Base, TimestampMixin):
    __tablename__ = "prescription_extensions"

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    prescription_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("prescriptions.id"), nullable=False, index=True
    )
    appointment_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("appointments.id"), nullable=False
    )
    doctor_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id"), nullable=False
    )
    previous_valid_to: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    new_valid_to: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)


class IdempotencyKey(Base, TimestampMixin):
    __tablename__ = "idempotency_keys"
    __table_args__ = (UniqueConstraint("scope", "key", name="uq_idempotency_scope_key"),)

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    scope: Mapped[str] = mapped_column(String(64), nullable=False)
    key: Mapped[str] = mapped_column(String(128), nullable=False)
    response_status: Mapped[int] = mapped_column(Integer, nullable=False)
    response_body: Mapped[dict[str, Any]] = mapped_column(PortableJSON, nullable=False)


class RefreshSession(Base, TimestampMixin):
    __tablename__ = "refresh_sessions"

    id: Mapped[uuid.UUID] = mapped_column(PortableUUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PortableUUID, ForeignKey("users.id"), nullable=False, index=True
    )
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
