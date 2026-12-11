import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.security import get_current_actor, require_roles
from app.db.session import get_db
from app.domain.policy import Actor, Role
from app.integrations.hospital_adapter import (
    HospitalAdapterProtocol,
    RecordCache,
    get_hospital_adapter,
    get_record_cache,
)
from app.integrations.ocr import (
    MalwareScannerProtocol,
    OCRProtocol,
    get_malware_scanner,
    get_ocr_provider,
)
from app.modules.audit.repository import AuditRepository
from app.modules.audit.service import AuditService
from app.modules.consent.router import get_consent_service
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
from app.modules.records.service import RecordService

router = APIRouter(prefix="/records", tags=["FHIR Records"])


def _get_record_service(
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
    consent_service: ConsentService = Depends(get_consent_service),
    hospital_adapter: HospitalAdapterProtocol = Depends(get_hospital_adapter),
    record_cache: RecordCache = Depends(get_record_cache),
    malware_scanner: MalwareScannerProtocol = Depends(get_malware_scanner),
    ocr: OCRProtocol = Depends(get_ocr_provider),
) -> RecordService:
    return RecordService(
        repo=RecordRepository(db),
        consent_service=consent_service,
        audit=AuditService(AuditRepository(db)),
        hospital_adapter=hospital_adapter,
        record_cache=record_cache,
        malware_scanner=malware_scanner,
        ocr=ocr,
        settings=settings,
    )


@router.get(
    "",
    response_model=RecordListResponse,
    summary="Read patient FHIR records (consent-gated for doctors, audited)",
)
async def list_records(
    patient_id: uuid.UUID | None = Query(default=None),
    actor: Actor = Depends(get_current_actor),
    service: RecordService = Depends(_get_record_service),
) -> RecordListResponse:
    return await service.list_records(actor, patient_id)


@router.post(
    "",
    response_model=RecordItemResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a validated FHIR R4 record (verified doctor only)",
)
async def create_record(
    payload: RecordCreateRequest,
    actor: Actor = Depends(require_roles(Role.DOCTOR)),
    service: RecordService = Depends(_get_record_service),
) -> RecordItemResponse:
    return await service.create_record(actor, payload)


@router.post(
    "/upload-url",
    response_model=PresignedUploadResponse,
    summary="Generate pre-signed MinIO upload URL for medical scans/PDFs",
)
async def create_upload_url(
    payload: PresignedUploadRequest,
    actor: Actor = Depends(get_current_actor),
    service: RecordService = Depends(_get_record_service),
) -> PresignedUploadResponse:
    return await service.create_presigned_upload(actor, payload)


@router.post(
    "/ocr-ingest",
    response_model=RecordItemResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Run malware scan + OCR to create a pending_review draft",
)
async def ocr_ingest(
    payload: OCRIngestRequest,
    actor: Actor = Depends(require_roles(Role.DOCTOR)),
    service: RecordService = Depends(_get_record_service),
) -> RecordItemResponse:
    return await service.ingest_ocr_draft(actor, payload)


@router.post(
    "/{record_id}/approve",
    response_model=RecordItemResponse,
    summary="Approve a pending_review OCR draft into a final FHIR record",
)
async def approve_ocr_draft(
    record_id: uuid.UUID,
    actor: Actor = Depends(require_roles(Role.DOCTOR)),
    service: RecordService = Depends(_get_record_service),
) -> RecordItemResponse:
    return await service.approve_ocr_draft(actor, record_id)
