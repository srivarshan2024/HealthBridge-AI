import uuid
from datetime import UTC, datetime, timedelta

from fastapi import status
from prometheus_client import Counter

from app.core.config import Settings
from app.core.errors import AppError
from app.db.models import Consent, EmergencyOverride, Notification
from app.domain.consent import (
    ConsentStatus,
    InvalidConsentTransitionError,
    transition_consent,
)
from app.domain.policy import Action, Actor, ResourceContext, can
from app.integrations.hospital_adapter import HospitalAdapterProtocol, RecordCache
from app.modules.audit.service import AuditService
from app.modules.consent.repository import ConsentRepository
from app.modules.consent.schemas import (
    ConsentDecisionRequest,
    ConsentListResponse,
    ConsentRequestCreate,
    ConsentResponse,
    EmergencyOverrideRequest,
    EmergencyOverrideResponse,
)

CONSENT_DECISIONS = Counter(
    "healthbridge_consent_decisions_total",
    "Total consent decisions",
    ["decision"],
)


def _to_response(c: Consent) -> ConsentResponse:
    return ConsentResponse(
        id=c.id,
        patient_id=c.patient_id,
        requester_id=c.requester_id,
        scope=c.scope,
        valid_from=c.valid_from,
        valid_to=c.valid_to,
        status=c.status,
        purpose=c.purpose,
        created_at=c.created_at,
    )


class ConsentService:
    """Central consent lifecycle, record caching, and emergency override service."""

    def __init__(
        self,
        repo: ConsentRepository,
        audit: AuditService,
        hospital_adapter: HospitalAdapterProtocol,
        record_cache: RecordCache,
        settings: Settings,
    ) -> None:
        self._repo = repo
        self._audit = audit
        self._hospital_adapter = hospital_adapter
        self._cache = record_cache
        self._settings = settings

    async def request_consent(self, actor: Actor, payload: ConsentRequestCreate) -> ConsentResponse:
        if not can(actor, Action.CONSENT_REQUEST, ResourceContext("consent")):
            raise AppError(
                code="FORBIDDEN",
                message="Not authorized to request consent",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        if not await self._repo.patient_exists(payload.patient_id):
            raise AppError(
                code="PATIENT_NOT_FOUND",
                message="Target patient not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        now = datetime.now(UTC)
        hours = min(payload.duration_hours, self._settings.MAX_CONSENT_DURATION_HOURS)
        consent = Consent(
            patient_id=payload.patient_id,
            requester_id=actor.user_id,
            scope=payload.scope,
            valid_from=now,
            valid_to=now + timedelta(hours=hours),
            status=ConsentStatus.PENDING.value,
            purpose=payload.purpose,
        )
        created = await self._repo.create_consent(consent)
        await self._audit.record(
            actor.user_id,
            "consent.requested",
            f"consent:{created.id}:patient:{payload.patient_id}",
        )
        return _to_response(created)

    async def list_my_consents(self, actor: Actor) -> ConsentListResponse:
        rows = await self._repo.list_for_actor(actor.user_id)
        return ConsentListResponse(items=[_to_response(c) for c in rows])

    async def decide_consent(
        self,
        actor: Actor,
        consent_id: uuid.UUID,
        payload: ConsentDecisionRequest,
    ) -> ConsentResponse:
        consent = await self._repo.get_consent(consent_id)
        if consent is None:
            raise AppError(
                code="CONSENT_NOT_FOUND",
                message="Consent request not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        if not can(
            actor,
            Action.CONSENT_DECIDE,
            ResourceContext("consent", patient_id=consent.patient_id),
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Only the patient may decide this consent request",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        target = ConsentStatus(payload.decision)
        try:
            next_status = transition_consent(ConsentStatus(consent.status), target)
        except InvalidConsentTransitionError as exc:
            raise AppError(
                code="INVALID_CONSENT_TRANSITION",
                message=str(exc),
                status_code=status.HTTP_409_CONFLICT,
            ) from exc

        now = datetime.now(UTC)
        hours = min(payload.duration_hours, self._settings.MAX_CONSENT_DURATION_HOURS)
        consent.status = next_status.value
        if next_status == ConsentStatus.APPROVED:
            consent.valid_from = now
            consent.valid_to = now + timedelta(hours=hours)
        await self._repo.save()

        CONSENT_DECISIONS.labels(decision=next_status.value).inc()
        await self._audit.record(
            actor.user_id,
            f"consent.{next_status.value}",
            f"consent:{consent.id}:patient:{consent.patient_id}",
        )

        # On approval, fetch past records on demand from HospitalAdapter and cache briefly
        if next_status == ConsentStatus.APPROVED:
            external_records = await self._hospital_adapter.fetch_patient_records(
                consent.patient_id, consent.scope
            )
            ttl = int((consent.valid_to - now).total_seconds())
            await self._cache.set_records(
                consent.patient_id, consent.requester_id, external_records, ttl
            )

        return _to_response(consent)

    async def revoke_consent(self, actor: Actor, consent_id: uuid.UUID) -> ConsentResponse:
        consent = await self._repo.get_consent(consent_id)
        if consent is None:
            raise AppError(
                code="CONSENT_NOT_FOUND",
                message="Consent not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        if not can(
            actor,
            Action.CONSENT_REVOKE,
            ResourceContext("consent", patient_id=consent.patient_id),
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Only the patient may revoke this consent",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        try:
            next_status = transition_consent(ConsentStatus(consent.status), ConsentStatus.REVOKED)
        except InvalidConsentTransitionError as exc:
            raise AppError(
                code="INVALID_CONSENT_TRANSITION",
                message=str(exc),
                status_code=status.HTTP_409_CONFLICT,
            ) from exc

        consent.status = next_status.value
        await self._repo.save()

        # Revocation takes effect immediately: invalidate cached hospital records
        await self._cache.invalidate(consent.patient_id, consent.requester_id)
        CONSENT_DECISIONS.labels(decision="revoked").inc()
        await self._audit.record(
            actor.user_id,
            "consent.revoked",
            f"consent:{consent.id}:patient:{consent.patient_id}",
        )
        return _to_response(consent)

    async def emergency_override(
        self, actor: Actor, payload: EmergencyOverrideRequest
    ) -> EmergencyOverrideResponse:
        if not can(actor, Action.EMERGENCY_OVERRIDE, ResourceContext("consent")):
            raise AppError(
                code="FORBIDDEN",
                message="Only verified doctors with MFA may invoke emergency override",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        if not await self._repo.patient_exists(payload.patient_id):
            raise AppError(
                code="PATIENT_NOT_FOUND",
                message="Target patient not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        now = datetime.now(UTC)
        valid_until = now + timedelta(hours=self._settings.EMERGENCY_OVERRIDE_DURATION_HOURS)
        override = EmergencyOverride(
            doctor_id=actor.user_id,
            patient_id=payload.patient_id,
            reason_code=payload.reason_code,
            justification=payload.justification,
            valid_until=valid_until,
            review_status="pending",
        )
        notif = Notification(
            user_id=payload.patient_id,
            channel="push",
            event_type="emergency_override",
            title="Emergency Record Access Alert",
            body=f"A verified doctor invoked emergency access (reason: {payload.reason_code}).",
            delivery_status="sent",
        )
        created = await self._repo.create_emergency_override(override, notif)
        await self._audit.record(
            actor.user_id,
            "consent.emergency_override",
            f"override:{created.id}:patient:{payload.patient_id}",
        )
        return EmergencyOverrideResponse(
            id=created.id,
            doctor_id=created.doctor_id,
            patient_id=created.patient_id,
            reason_code=created.reason_code,
            valid_until=created.valid_until,
            review_status=created.review_status,
        )

    async def get_access_context(
        self, patient_id: uuid.UUID, doctor_id: uuid.UUID
    ) -> tuple[bool, bool, frozenset[str]]:
        """Centralized check returning (has_active_consent, has_emergency_override, scopes)."""
        now = datetime.now(UTC)
        consent = await self._repo.get_active_consent(patient_id, doctor_id, now)
        if consent is not None:
            scopes = frozenset(s.strip() for s in consent.scope.split(",") if s.strip())
            return True, False, scopes

        override = await self._repo.get_active_override(patient_id, doctor_id, now)
        if override is not None:
            return False, True, frozenset()

        return False, False, frozenset()
