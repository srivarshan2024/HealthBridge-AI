import uuid
from datetime import UTC, datetime

from fastapi import status

from app.core.errors import AppError
from app.domain.policy import Action, Actor, ResourceContext, can
from app.integrations.doctor_registry import DoctorRegistryProtocol
from app.modules.doctors.repository import DoctorRepository
from app.modules.doctors.schemas import (
    DoctorListResponse,
    DoctorProfileResponse,
    DoctorVerifyResponse,
)


class DoctorService:
    """Business logic for doctor profiles, directory, and registry verification."""

    def __init__(self, repo: DoctorRepository, registry: DoctorRegistryProtocol) -> None:
        self._repo = repo
        self._registry = registry

    async def get_my_profile(self, actor: Actor) -> DoctorProfileResponse:
        res = await self._repo.get_doctor_with_details(actor.user_id)
        if res is None:
            raise AppError(
                code="DOCTOR_NOT_FOUND",
                message="Doctor profile not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        user, doc, hosp = res
        return DoctorProfileResponse(
            user_id=user.id,
            name=user.name,
            registry_id=doc.registry_id,
            hospital_id=hosp.id,
            hospital_name=hosp.name,
            specialty=doc.specialty,
            verified=doc.verified_at is not None,
            verified_at=doc.verified_at,
            verification_source=doc.verification_source,
        )

    async def list_verified_doctors(
        self, cursor: uuid.UUID | None, limit: int
    ) -> DoctorListResponse:
        rows = await self._repo.list_verified_doctors(cursor=cursor, limit=limit)
        has_more = len(rows) > limit
        page = rows[:limit]
        items = [
            DoctorProfileResponse(
                user_id=user.id,
                name=user.name,
                registry_id=doc.registry_id,
                hospital_id=hosp.id,
                hospital_name=hosp.name,
                specialty=doc.specialty,
                verified=True,
                verified_at=doc.verified_at,
                verification_source=doc.verification_source,
            )
            for user, doc, hosp in page
        ]
        next_cursor = page[-1][0].id if has_more and page else None
        return DoctorListResponse(items=items, next_cursor=next_cursor)

    async def verify_doctor(self, actor: Actor, doctor_id: uuid.UUID) -> DoctorVerifyResponse:
        if not can(actor, Action.ADMIN_DOCTOR_VERIFY, ResourceContext("doctor")):
            raise AppError(
                code="FORBIDDEN",
                message="Only admins may verify doctors",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        res = await self._repo.get_doctor_with_details(doctor_id)
        if res is None:
            raise AppError(
                code="DOCTOR_NOT_FOUND",
                message="Doctor not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        _, doc, _ = res
        reg_result = await self._registry.verify_registration(doc.registry_id)
        if not (reg_result.found and reg_result.active):
            raise AppError(
                code="REGISTRY_VERIFICATION_FAILED",
                message="Doctor registration could not be verified in medical registry",
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            )

        doc.verified_at = datetime.now(UTC)
        doc.verification_source = reg_result.source
        await self._repo.save()

        return DoctorVerifyResponse(
            user_id=doc.user_id,
            registry_id=doc.registry_id,
            verified=True,
            verified_at=doc.verified_at,
            verification_source=doc.verification_source,
        )
