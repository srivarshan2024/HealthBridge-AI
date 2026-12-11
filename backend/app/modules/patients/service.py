from fastapi import status

from app.core.config import Settings
from app.core.crypto import hash_abha
from app.core.errors import AppError
from app.domain.policy import Action, Actor, ResourceContext, can
from app.modules.patients.repository import PatientRepository
from app.modules.patients.schemas import (
    PatientABHALookupResponse,
    PatientProfileResponse,
    PatientProfileUpdateRequest,
)


def _to_initials(full_name: str) -> str:
    parts = [p for p in full_name.strip().split() if p]
    return " ".join(f"{p[0].upper()}." for p in parts)


class PatientService:
    """Business logic for patient profiles and privacy-preserving ABHA lookup."""

    def __init__(self, repo: PatientRepository, settings: Settings) -> None:
        self._repo = repo
        self._settings = settings

    async def get_my_profile(self, actor: Actor) -> PatientProfileResponse:
        if not can(
            actor,
            Action.PATIENT_PROFILE_READ,
            ResourceContext("patient", patient_id=actor.user_id),
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Not authorized to read patient profile",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        res = await self._repo.get_patient_with_user(actor.user_id)
        if res is None:
            raise AppError(
                code="PATIENT_NOT_FOUND",
                message="Patient profile not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        user, patient = res
        return PatientProfileResponse(
            user_id=user.id,
            name=user.name,
            phone=user.phone,
            abha_masked=user.abha_masked,
            aadhaar_verified=user.aadhaar_verified,
            date_of_birth=patient.date_of_birth,
            blood_group=patient.blood_group,
            conditions=list(patient.conditions),
            allergies=list(patient.allergies),
        )

    async def update_my_profile(
        self, actor: Actor, payload: PatientProfileUpdateRequest
    ) -> PatientProfileResponse:
        if not can(
            actor,
            Action.PATIENT_PROFILE_READ,
            ResourceContext("patient", patient_id=actor.user_id),
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Not authorized to update patient profile",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        res = await self._repo.get_patient_with_user(actor.user_id)
        if res is None:
            raise AppError(
                code="PATIENT_NOT_FOUND",
                message="Patient profile not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        user, patient = res
        if payload.blood_group is not None:
            patient.blood_group = payload.blood_group
        if payload.conditions is not None:
            patient.conditions = payload.conditions
        if payload.allergies is not None:
            patient.allergies = payload.allergies

        await self._repo.save()
        return await self.get_my_profile(actor)

    async def lookup_by_abha(self, actor: Actor, abha_number: str) -> PatientABHALookupResponse:
        if not can(actor, Action.PATIENT_ABHA_LOOKUP, ResourceContext("patient")):
            raise AppError(
                code="FORBIDDEN",
                message="Not authorized to look up patients by ABHA",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        pepper = self._settings.ABHA_PEPPER or "demo-pepper-for-seed"
        abha_hash = hash_abha(abha_number, pepper)
        user = await self._repo.find_by_abha_hash(abha_hash)
        if user is None:
            raise AppError(
                code="PATIENT_NOT_FOUND",
                message="No active patient found for this ABHA number",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        return PatientABHALookupResponse(
            patient_id=user.id,
            initials=_to_initials(user.name),
            abha_masked=user.abha_masked or "XX-XXXX-XXXX-****",
        )
