from fastapi import APIRouter, Depends, Header, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.rate_limit import rate_limit
from app.core.security import require_roles
from app.db.session import get_db
from app.domain.policy import Actor, Role
from app.integrations.key_vault import KeyVaultProtocol, get_key_vault
from app.modules.audit.repository import AuditRepository
from app.modules.audit.service import AuditService
from app.modules.dispensing.repository import DispensingRepository
from app.modules.dispensing.schemas import (
    PharmacyDispenseRequest,
    PharmacyDispenseResponse,
    PharmacyLedgerResponse,
    PharmacyVerifyRequest,
    PharmacyVerifyResponse,
)
from app.modules.dispensing.service import DispensingService

router = APIRouter(prefix="/pharmacy", tags=["Pharmacy Dispensing"])


def _get_dispensing_service(
    db: AsyncSession = Depends(get_db),
    vault: KeyVaultProtocol = Depends(get_key_vault),
) -> DispensingService:
    return DispensingService(
        db=db,
        repo=DispensingRepository(db),
        audit=AuditService(AuditRepository(db)),
        vault=vault,
    )


@router.post(
    "/verify",
    response_model=PharmacyVerifyResponse,
    dependencies=[Depends(rate_limit("pharmacy_verify", "30/minute"))],
    summary="Verify prescription QR token (signature, status, valid_to, remaining qty)",
)
async def verify_prescription_qr(
    payload: PharmacyVerifyRequest,
    actor: Actor = Depends(require_roles(Role.PHARMACIST)),
    service: DispensingService = Depends(_get_dispensing_service),
) -> PharmacyVerifyResponse:
    return await service.verify_qr(actor, payload.qr_token)


@router.post(
    "/dispense",
    response_model=PharmacyDispenseResponse,
    dependencies=[Depends(rate_limit("pharmacy_dispense", "30/minute"))],
    summary="Transactionally dispense prescription item with row lock & idempotency",
)
async def dispense_prescription_item(
    payload: PharmacyDispenseRequest,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    actor: Actor = Depends(require_roles(Role.PHARMACIST)),
    service: DispensingService = Depends(_get_dispensing_service),
) -> PharmacyDispenseResponse:
    if not idempotency_key or not idempotency_key.strip():
        raise AppError(
            code="IDEMPOTENCY_KEY_REQUIRED",
            message="Idempotency-Key header is required for dispensing",
            status_code=status.HTTP_400_BAD_REQUEST,
        )
    return await service.dispense(actor, idempotency_key.strip(), payload)


@router.get(
    "/ledger",
    response_model=PharmacyLedgerResponse,
    summary="Get local pharmacy dispense ledger",
)
async def get_pharmacy_ledger(
    actor: Actor = Depends(require_roles(Role.PHARMACIST)),
    service: DispensingService = Depends(_get_dispensing_service),
) -> PharmacyLedgerResponse:
    return await service.get_local_ledger(actor)
