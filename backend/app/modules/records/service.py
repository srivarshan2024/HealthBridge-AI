import uuid
from typing import Any

from fastapi import status
from fhir.resources import get_fhir_model_class

from app.core.config import Settings
from app.core.errors import AppError
from app.db.models import Record
from app.domain.policy import Action, Actor, ResourceContext, Role, can
from app.integrations.hospital_adapter import HospitalAdapterProtocol, RecordCache
from app.integrations.ocr import MalwareScannerProtocol, OCRProtocol
from app.modules.audit.service import AuditService
from app.modules.consent.service import ConsentService
from app.modules.records.repository import RecordRepository
from app.modules.records.schemas import (
    OCRIngestRequest,
    PresignedUploadRequest,
    PresignedUploadResponse,
    RecordCreateRequest,
    RecordItemResponse,
    RecordListResponse,
)

_ALLOWED_FHIR_TYPES = frozenset(
    {
        "Patient",
        "Condition",
        "Observation",
        "DiagnosticReport",
        "MedicationRequest",
        "AllergyIntolerance",
        "DocumentReference",
    }
)
_ALLOWED_UPLOAD_TYPES = frozenset({"application/pdf", "image/png", "image/jpeg"})


def validate_fhir_resource(payload: dict[str, Any]) -> str:
    """Validate incoming dict against FHIR R4 using fhir.resources. Returns resourceType."""
    rtype = payload.get("resourceType")
    if not isinstance(rtype, str) or rtype not in _ALLOWED_FHIR_TYPES:
        raise AppError(
            code="INVALID_FHIR_RESOURCE",
            message=f"Unsupported or missing FHIR resourceType: {rtype}",
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        )
    try:
        model_cls = get_fhir_model_class(rtype)
        model_cls.model_validate(payload)
    except Exception as exc:
        raise AppError(
            code="INVALID_FHIR_RESOURCE",
            message=f"FHIR R4 validation failed: {exc}",
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        ) from exc
    return rtype


class RecordService:
    """Business rules for consent-gated FHIR records, hospital fetch, and OCR pipeline."""

    def __init__(
        self,
        repo: RecordRepository,
        consent_service: ConsentService,
        audit: AuditService,
        hospital_adapter: HospitalAdapterProtocol,
        record_cache: RecordCache,
        malware_scanner: MalwareScannerProtocol,
        ocr: OCRProtocol,
        settings: Settings,
    ) -> None:
        self._repo = repo
        self._consent = consent_service
        self._audit = audit
        self._hospital_adapter = hospital_adapter
        self._cache = record_cache
        self._scanner = malware_scanner
        self._ocr = ocr
        self._settings = settings

    async def list_records(self, actor: Actor, patient_id: uuid.UUID | None) -> RecordListResponse:
        target_patient = actor.user_id if actor.role == Role.PATIENT else patient_id
        if target_patient is None:
            raise AppError(
                code="PATIENT_ID_REQUIRED",
                message="patient_id query parameter is required",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        has_consent = False
        has_override = False
        scopes: frozenset[str] = frozenset()
        if actor.role == Role.DOCTOR:
            has_consent, has_override, scopes = await self._consent.get_access_context(
                target_patient, actor.user_id
            )

        allowed = can(
            actor,
            Action.RECORD_READ,
            ResourceContext(
                "record",
                patient_id=target_patient,
                has_active_consent=has_consent,
                has_emergency_override=has_override,
                consent_scopes=scopes,
                required_scope="records:read",
            ),
        )
        if not allowed:
            await self._audit.record(
                actor.user_id,
                "records.read.denied",
                f"records:patient:{target_patient}",
            )
            raise AppError(
                code="CONSENT_REQUIRED",
                message="Active patient consent or emergency override is required",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        await self._audit.record(
            actor.user_id,
            "records.read.allowed",
            f"records:patient:{target_patient}",
        )

        platform_rows = await self._repo.list_patient_records(target_patient)
        items = [
            RecordItemResponse(
                id=r.id,
                patient_id=r.patient_id,
                hospital_id=r.hospital_id,
                type=r.type,
                status=r.status,
                source="platform",
                fhir_resource=r.fhir_resource,
                created_at=r.created_at,
            )
            for r in platform_rows
        ]

        if actor.role == Role.DOCTOR:
            cached = await self._cache.get_records(target_patient, actor.user_id)
            if cached is None:
                scope_str = ",".join(sorted(scopes)) if scopes else "records:read"
                cached = await self._hospital_adapter.fetch_patient_records(
                    target_patient, scope_str
                )
            for ext in cached:
                items.append(
                    RecordItemResponse(
                        patient_id=target_patient,
                        type=str(ext.get("resourceType", "Observation")),
                        status="final",
                        source="external_hospital",
                        fhir_resource=ext,
                    )
                )

        return RecordListResponse(items=items)

    async def create_record(self, actor: Actor, payload: RecordCreateRequest) -> RecordItemResponse:
        if not can(
            actor,
            Action.RECORD_WRITE,
            ResourceContext("record", patient_id=payload.patient_id),
        ):
            await self._audit.record(
                actor.user_id,
                "records.write.denied",
                f"records:patient:{payload.patient_id}",
            )
            raise AppError(
                code="FORBIDDEN",
                message="Only verified doctors with MFA may create clinical records",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        rtype = validate_fhir_resource(payload.fhir_resource)
        hospital_id = await self._repo.get_doctor_hospital_id(actor.user_id)
        if hospital_id is None:
            raise AppError(
                code="DOCTOR_NOT_FOUND",
                message="Doctor hospital profile not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        record = Record(
            patient_id=payload.patient_id,
            hospital_id=hospital_id,
            type=rtype,
            fhir_resource=payload.fhir_resource,
            created_by=actor.user_id,
            status="final",
        )
        created = await self._repo.create_record(record)
        await self._audit.record(
            actor.user_id,
            "records.created",
            f"record:{created.id}:patient:{payload.patient_id}",
        )
        return RecordItemResponse(
            id=created.id,
            patient_id=created.patient_id,
            hospital_id=created.hospital_id,
            type=created.type,
            status=created.status,
            source="platform",
            fhir_resource=created.fhir_resource,
            created_at=created.created_at,
        )

    async def create_presigned_upload(
        self, actor: Actor, payload: PresignedUploadRequest
    ) -> PresignedUploadResponse:
        if payload.content_type not in _ALLOWED_UPLOAD_TYPES:
            raise AppError(
                code="UNSUPPORTED_FILE_TYPE",
                message="Only PDF, PNG, and JPEG uploads are permitted",
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            )
        safe_name = payload.filename.replace("/", "_").replace("\\", "_")
        object_key = f"uploads/{actor.user_id}/{uuid.uuid4()}-{safe_name}"
        upload_url = (
            f"{self._settings.S3_ENDPOINT_URL}/{self._settings.S3_BUCKET_NAME}/{object_key}"
        )
        return PresignedUploadResponse(object_key=object_key, upload_url=upload_url)

    async def ingest_ocr_draft(self, actor: Actor, payload: OCRIngestRequest) -> RecordItemResponse:
        if not can(actor, Action.RECORD_WRITE, ResourceContext("record")):
            raise AppError(
                code="FORBIDDEN",
                message="Only verified doctors may ingest OCR documents",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        scan = await self._scanner.scan_object(payload.object_key)
        if not scan.clean:
            raise AppError(
                code="MALWARE_DETECTED",
                message=f"Uploaded file failed malware scan: {scan.detail}",
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            )

        ocr_res = await self._ocr.extract(payload.object_key, payload.patient_id)
        hospital_id = await self._repo.get_doctor_hospital_id(actor.user_id)
        if hospital_id is None:
            raise AppError(
                code="DOCTOR_NOT_FOUND",
                message="Doctor hospital profile not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        draft = Record(
            patient_id=payload.patient_id,
            hospital_id=hospital_id,
            type=ocr_res.suggested_resource_type,
            fhir_resource=ocr_res.structured_draft,
            created_by=actor.user_id,
            status="pending_review",
            object_key=payload.object_key,
        )
        created = await self._repo.create_record(draft)
        await self._audit.record(
            actor.user_id,
            "records.ocr_draft_created",
            f"record:{created.id}:patient:{payload.patient_id}",
        )
        return RecordItemResponse(
            id=created.id,
            patient_id=created.patient_id,
            hospital_id=created.hospital_id,
            type=created.type,
            status=created.status,
            source="platform",
            fhir_resource=created.fhir_resource,
            created_at=created.created_at,
        )

    async def approve_ocr_draft(self, actor: Actor, record_id: uuid.UUID) -> RecordItemResponse:
        if not can(actor, Action.RECORD_OCR_REVIEW, ResourceContext("record")):
            raise AppError(
                code="FORBIDDEN",
                message="Only verified doctors may approve OCR drafts",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        rec = await self._repo.get_record(record_id)
        if rec is None:
            raise AppError(
                code="RECORD_NOT_FOUND",
                message="Record not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        if rec.status != "pending_review":
            raise AppError(
                code="INVALID_RECORD_STATUS",
                message="Only pending_review drafts can be approved",
                status_code=status.HTTP_409_CONFLICT,
            )
        validate_fhir_resource(rec.fhir_resource)
        rec.status = "final"
        await self._repo.save()
        await self._audit.record(
            actor.user_id,
            "records.ocr_approved",
            f"record:{rec.id}:patient:{rec.patient_id}",
        )
        return RecordItemResponse(
            id=rec.id,
            patient_id=rec.patient_id,
            hospital_id=rec.hospital_id,
            type=rec.type,
            status=rec.status,
            source="platform",
            fhir_resource=rec.fhir_resource,
            created_at=rec.created_at,
        )
