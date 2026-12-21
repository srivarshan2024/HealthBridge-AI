import uuid
from dataclasses import dataclass, field
from enum import StrEnum


class Role(StrEnum):
    PATIENT = "patient"
    DOCTOR = "doctor"
    PHARMACIST = "pharmacist"
    ADMIN = "admin"


class Action(StrEnum):
    # Patient & Profile
    PATIENT_PROFILE_READ = "patient:profile:read"
    PATIENT_ACCESS_HISTORY_READ = "patient:access_history:read"
    PATIENT_ABHA_LOOKUP = "patient:abha:lookup"

    # Consent
    CONSENT_REQUEST = "consent:request"
    CONSENT_DECIDE = "consent:decide"
    CONSENT_REVOKE = "consent:revoke"
    EMERGENCY_OVERRIDE = "consent:emergency_override"

    # Records
    RECORD_READ = "record:read"
    RECORD_WRITE = "record:write"
    RECORD_OCR_REVIEW = "record:ocr:review"

    # Prescriptions & Dispensing
    PRESCRIPTION_READ = "prescription:read"
    PRESCRIPTION_CREATE = "prescription:create"
    PRESCRIPTION_SIGN = "prescription:sign"
    PRESCRIPTION_REVOKE = "prescription:revoke"
    PRESCRIPTION_EXTEND = "prescription:extend"
    PHARMACY_VERIFY = "pharmacy:verify"
    PHARMACY_DISPENSE = "pharmacy:dispense"

    # Appointments & Check-ins
    APPOINTMENT_READ = "appointment:read"
    APPOINTMENT_BOOK = "appointment:book"
    APPOINTMENT_MANAGE = "appointment:manage"
    CHECKIN_WRITE = "checkin:write"
    CHECKIN_READ = "checkin:read"

    # Wellness AI
    AI_CHAT = "ai:chat"

    # Admin
    ADMIN_DOCTOR_VERIFY = "admin:doctor:verify"
    ADMIN_USER_MANAGE = "admin:user:manage"
    ADMIN_OVERRIDE_REVIEW = "admin:override:review"
    ADMIN_AUDIT_VERIFY = "admin:audit:verify"
    ADMIN_METRICS_READ = "admin:metrics:read"
    ADMIN_BREACH_REPORT = "admin:breach:report"


@dataclass(frozen=True)
class Actor:
    """Authenticated principal evaluated by the policy layer."""

    user_id: uuid.UUID
    role: Role
    keycloak_sub: str
    mfa_verified: bool = False
    is_verified_doctor: bool = False
    pharmacy_id: uuid.UUID | None = None
    status: str = "active"


@dataclass(frozen=True)
class ResourceContext:
    """Object-level attributes for authorization decisions."""

    resource_type: str
    owner_id: uuid.UUID | None = None
    patient_id: uuid.UUID | None = None
    doctor_id: uuid.UUID | None = None
    pharmacy_id: uuid.UUID | None = None
    has_active_consent: bool = False
    has_emergency_override: bool = False
    consent_scopes: frozenset[str] = field(default_factory=frozenset)
    required_scope: str | None = None
    qr_verified: bool = False


def can(actor: Actor, action: Action, resource: ResourceContext) -> bool:
    """Central authorization policy: can(actor, action, resource)."""
    if actor.status != "active":
        return False

    if actor.role == Role.PATIENT:
        return _can_patient(actor, action, resource)
    if actor.role == Role.DOCTOR:
        return _can_doctor(actor, action, resource)
    if actor.role == Role.PHARMACIST:
        return _can_pharmacist(actor, action, resource)
    if actor.role == Role.ADMIN:
        return _can_admin(action, resource)
    return False


def _is_own_patient_resource(actor: Actor, resource: ResourceContext) -> bool:
    target_patient = resource.patient_id or resource.owner_id
    return target_patient is not None and target_patient == actor.user_id


def _can_patient(actor: Actor, action: Action, resource: ResourceContext) -> bool:
    if action in {
        Action.PATIENT_PROFILE_READ,
        Action.PATIENT_ACCESS_HISTORY_READ,
        Action.CONSENT_DECIDE,
        Action.CONSENT_REVOKE,
        Action.RECORD_READ,
        Action.PRESCRIPTION_READ,
        Action.APPOINTMENT_READ,
        Action.APPOINTMENT_BOOK,
        Action.APPOINTMENT_MANAGE,
        Action.CHECKIN_WRITE,
        Action.CHECKIN_READ,
        Action.AI_CHAT,
    }:
        return _is_own_patient_resource(actor, resource)
    return False


def _can_doctor(actor: Actor, action: Action, resource: ResourceContext) -> bool:
    # Section 4: Doctors must have TOTP MFA enrolled/verified
    if not actor.mfa_verified:
        return False

    if action == Action.PATIENT_ABHA_LOOKUP:
        return True

    if action == Action.CONSENT_REQUEST:
        return True

    if action == Action.EMERGENCY_OVERRIDE:
        return actor.is_verified_doctor

    if action == Action.RECORD_READ:
        if not (resource.has_active_consent or resource.has_emergency_override):
            return False
        if resource.has_active_consent and resource.required_scope:
            return resource.required_scope in resource.consent_scopes
        return True

    if action in {
        Action.RECORD_WRITE,
        Action.RECORD_OCR_REVIEW,
        Action.PRESCRIPTION_CREATE,
        Action.PRESCRIPTION_SIGN,
    }:
        return actor.is_verified_doctor

    if action in {Action.PRESCRIPTION_REVOKE, Action.PRESCRIPTION_EXTEND}:
        return actor.is_verified_doctor and resource.doctor_id == actor.user_id

    if action == Action.PRESCRIPTION_READ:
        return resource.doctor_id == actor.user_id or resource.has_active_consent

    if action in {Action.APPOINTMENT_READ, Action.APPOINTMENT_MANAGE}:
        return resource.doctor_id == actor.user_id

    if action == Action.CHECKIN_READ:
        return resource.has_active_consent

    return False


def _can_pharmacist(actor: Actor, action: Action, resource: ResourceContext) -> bool:
    if actor.pharmacy_id is None:
        return False
    if action in {Action.PHARMACY_VERIFY, Action.PHARMACY_DISPENSE}:
        return True
    if action == Action.PRESCRIPTION_READ:
        return resource.qr_verified
    return False


def _can_admin(action: Action, resource: ResourceContext) -> bool:
    # Section 10: Admin cannot read patient medical content
    if resource.resource_type in {"record", "fhir_resource", "checkin", "ai_message"}:
        return False
    return action in {
        Action.ADMIN_DOCTOR_VERIFY,
        Action.ADMIN_USER_MANAGE,
        Action.ADMIN_OVERRIDE_REVIEW,
        Action.ADMIN_AUDIT_VERIFY,
        Action.ADMIN_METRICS_READ,
        Action.ADMIN_BREACH_REPORT,
    }
