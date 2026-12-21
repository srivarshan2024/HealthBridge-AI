import uuid
from datetime import UTC, datetime

from fastapi import status

from app.core.crypto import hash_password
from app.core.errors import AppError
from app.db.models import Doctor, Notification, Pharmacy, User
from app.domain.policy import Action, Actor, ResourceContext, can
from app.modules.admin.repository import AdminRepository
from app.modules.admin.schemas import (
    AdminCreateDoctorRequest,
    AdminCreatePharmacistRequest,
    AdminMetricsResponse,
    AdminUserItem,
    AdminUserListResponse,
    BreachReportRequest,
    BreachReportResponse,
    EmergencyOverrideItem,
    EmergencyOverrideListResponse,
    HospitalListItem,
    HospitalListResponse,
    OverrideReviewRequest,
    PharmacyCreateRequest,
    PharmacyListItem,
    PharmacyListResponse,
    UserStatusUpdateRequest,
    VerificationQueueItem,
    VerificationQueueResponse,
)
from app.modules.audit.service import AuditService


class AdminService:
    """Admin operations (verification queue, overrides, user management, metrics, breach report)."""

    def __init__(self, repo: AdminRepository, audit: AuditService) -> None:
        self._repo = repo
        self._audit = audit

    def _require(self, actor: Actor, action: Action, resource_type: str) -> None:
        if not can(actor, action, ResourceContext(resource_type)):
            raise AppError(
                code="FORBIDDEN",
                message="Admin permission required",
                status_code=status.HTTP_403_FORBIDDEN,
            )

    async def list_hospitals(self, actor: Actor) -> HospitalListResponse:
        self._require(actor, Action.ADMIN_USER_MANAGE, "user")
        rows = await self._repo.list_hospitals()
        return HospitalListResponse(
            items=[
                HospitalListItem(
                    id=h.id, name=h.name, code=h.code, city=h.city, is_active=h.is_active
                )
                for h in rows
            ]
        )

    async def list_pharmacies(self, actor: Actor) -> PharmacyListResponse:
        self._require(actor, Action.ADMIN_USER_MANAGE, "user")
        rows = await self._repo.list_pharmacies()
        return PharmacyListResponse(
            items=[
                PharmacyListItem(
                    id=p.id,
                    name=p.name,
                    license_number=p.license_number,
                    city=p.city,
                    is_active=p.is_active,
                )
                for p in rows
            ]
        )

    async def create_pharmacy(
        self, actor: Actor, payload: PharmacyCreateRequest
    ) -> PharmacyListItem:
        self._require(actor, Action.ADMIN_USER_MANAGE, "user")
        existing = await self._repo.get_pharmacy_by_license(payload.license_number)
        if existing is not None:
            raise AppError(
                code="PHARMACY_LICENSE_EXISTS",
                message="A pharmacy with this license number already exists",
                status_code=status.HTTP_409_CONFLICT,
            )
        pharmacy = Pharmacy(
            name=payload.name.strip(),
            license_number=payload.license_number.strip(),
            city=payload.city.strip(),
            is_active=True,
        )
        await self._repo.add(pharmacy)
        await self._repo.save()
        await self._audit.record(actor.user_id, "admin.pharmacy.create", f"pharmacy:{pharmacy.id}")
        return PharmacyListItem(
            id=pharmacy.id,
            name=pharmacy.name,
            license_number=pharmacy.license_number,
            city=pharmacy.city,
            is_active=pharmacy.is_active,
        )

    async def create_doctor(
        self, actor: Actor, payload: AdminCreateDoctorRequest
    ) -> AdminUserItem:
        self._require(actor, Action.ADMIN_USER_MANAGE, "user")
        email = payload.email.strip().lower()
        if await self._repo.get_user_by_email(email) is not None:
            raise AppError(
                code="EMAIL_ALREADY_EXISTS",
                message="A user with this email already exists",
                status_code=status.HTTP_409_CONFLICT,
            )
        if await self._repo.get_doctor_by_registry(payload.registry_id) is not None:
            raise AppError(
                code="REGISTRY_ID_EXISTS",
                message="A doctor with this registry ID already exists",
                status_code=status.HTTP_409_CONFLICT,
            )
        hospital = await self._repo.get_hospital(payload.hospital_id)
        if hospital is None or not hospital.is_active:
            raise AppError(
                code="HOSPITAL_NOT_FOUND",
                message="Hospital not found or inactive",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        uid = uuid.uuid4()
        user = User(
            id=uid,
            role="doctor",
            name=payload.name.strip(),
            email=email,
            password_hash=hash_password(payload.password),
            phone=None,
            abha_number_hash=None,
            abha_masked=None,
            keycloak_sub=f"local-doctor-{uid}",
            aadhaar_verified=False,
            status="active",
        )
        doc = Doctor(
            user_id=uid,
            registry_id=payload.registry_id.strip(),
            hospital_id=payload.hospital_id,
            specialty=payload.specialty.strip(),
            verified_at=datetime.now(UTC) if payload.verified else None,
            verification_source="admin_manual" if payload.verified else None,
            public_key_pem=None,
        )
        await self._repo.add(user)
        await self._repo.add(doc)
        await self._repo.save()
        await self._audit.record(actor.user_id, "admin.user.create_doctor", f"user:{uid}")
        return AdminUserItem(
            id=user.id,
            role=user.role,
            name=user.name,
            abha_masked=user.abha_masked,
            status=user.status,
        )

    async def create_pharmacist(
        self, actor: Actor, payload: AdminCreatePharmacistRequest
    ) -> AdminUserItem:
        self._require(actor, Action.ADMIN_USER_MANAGE, "user")
        email = payload.email.strip().lower()
        if await self._repo.get_user_by_email(email) is not None:
            raise AppError(
                code="EMAIL_ALREADY_EXISTS",
                message="A user with this email already exists",
                status_code=status.HTTP_409_CONFLICT,
            )
        pharmacy = await self._repo.get_pharmacy(payload.pharmacy_id)
        if pharmacy is None or not pharmacy.is_active:
            raise AppError(
                code="PHARMACY_NOT_FOUND",
                message="Pharmacy not found or inactive",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        uid = uuid.uuid4()
        user = User(
            id=uid,
            role="pharmacist",
            name=payload.name.strip(),
            email=email,
            password_hash=hash_password(payload.password),
            phone=None,
            abha_number_hash=None,
            abha_masked=None,
            keycloak_sub=f"local-pharmacist-{uid}",
            aadhaar_verified=False,
            status="active",
            pharmacy_id=payload.pharmacy_id,
        )
        await self._repo.add(user)
        await self._repo.save()
        await self._audit.record(actor.user_id, "admin.user.create_pharmacist", f"user:{uid}")
        return AdminUserItem(
            id=user.id,
            role=user.role,
            name=user.name,
            abha_masked=user.abha_masked,
            status=user.status,
        )

    async def get_verification_queue(self, actor: Actor) -> VerificationQueueResponse:
        self._require(actor, Action.ADMIN_DOCTOR_VERIFY, "doctor")
        rows = await self._repo.list_unverified_doctors()
        return VerificationQueueResponse(
            items=[
                VerificationQueueItem(
                    doctor_id=doc.user_id,
                    name=user.name,
                    registry_id=doc.registry_id,
                    hospital_id=doc.hospital_id,
                    specialty=doc.specialty,
                    created_at=doc.created_at,
                )
                for user, doc in rows
            ]
        )

    async def list_users(self, actor: Actor) -> AdminUserListResponse:
        self._require(actor, Action.ADMIN_USER_MANAGE, "user")
        users = await self._repo.list_users()
        return AdminUserListResponse(
            items=[
                AdminUserItem(
                    id=u.id,
                    role=u.role,
                    name=u.name,
                    abha_masked=u.abha_masked,
                    status=u.status,
                )
                for u in users
            ]
        )

    async def update_user_status(
        self, actor: Actor, user_id: uuid.UUID, payload: UserStatusUpdateRequest
    ) -> AdminUserItem:
        self._require(actor, Action.ADMIN_USER_MANAGE, "user")
        user = await self._repo.get_user(user_id)
        if user is None:
            raise AppError(
                code="USER_NOT_FOUND",
                message="User not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        user.status = payload.status
        await self._repo.save()
        await self._audit.record(
            actor.user_id,
            f"admin.user_status.{payload.status}",
            f"user:{user.id}",
        )
        return AdminUserItem(
            id=user.id,
            role=user.role,
            name=user.name,
            abha_masked=user.abha_masked,
            status=user.status,
        )

    async def list_emergency_overrides(self, actor: Actor) -> EmergencyOverrideListResponse:
        self._require(actor, Action.ADMIN_OVERRIDE_REVIEW, "emergency_override")
        rows = await self._repo.list_emergency_overrides()
        return EmergencyOverrideListResponse(
            items=[
                EmergencyOverrideItem(
                    id=o.id,
                    doctor_id=o.doctor_id,
                    patient_id=o.patient_id,
                    reason_code=o.reason_code,
                    justification=o.justification,
                    valid_until=o.valid_until,
                    review_status=o.review_status,
                )
                for o in rows
            ]
        )

    async def review_emergency_override(
        self, actor: Actor, override_id: uuid.UUID, payload: OverrideReviewRequest
    ) -> EmergencyOverrideItem:
        self._require(actor, Action.ADMIN_OVERRIDE_REVIEW, "emergency_override")
        ov = await self._repo.get_override(override_id)
        if ov is None:
            raise AppError(
                code="OVERRIDE_NOT_FOUND",
                message="Emergency override not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        ov.review_status = payload.review_status
        ov.reviewed_by = actor.user_id
        await self._repo.save()
        await self._audit.record(
            actor.user_id,
            f"admin.override_review.{payload.review_status}",
            f"override:{ov.id}:patient:{ov.patient_id}",
        )
        return EmergencyOverrideItem(
            id=ov.id,
            doctor_id=ov.doctor_id,
            patient_id=ov.patient_id,
            reason_code=ov.reason_code,
            justification=ov.justification,
            valid_until=ov.valid_until,
            review_status=ov.review_status,
        )

    async def get_metrics(self, actor: Actor) -> AdminMetricsResponse:
        self._require(actor, Action.ADMIN_METRICS_READ, "system")
        counts = await self._repo.get_system_counts()
        return AdminMetricsResponse(**counts)

    async def report_breach(
        self, actor: Actor, payload: BreachReportRequest
    ) -> BreachReportResponse:
        self._require(actor, Action.ADMIN_BREACH_REPORT, "breach_report")
        notifs = [
            Notification(
                user_id=uid,
                channel="push",
                event_type="dpdp_breach_notice",
                title="Important Privacy Notice",
                body=payload.summary,
                delivery_status="sent",
            )
            for uid in payload.affected_user_ids
        ]
        await self._repo.add_notifications(notifs)
        await self._repo.save()
        await self._audit.record(
            actor.user_id,
            "admin.breach_report",
            f"breach_notice:count:{len(payload.affected_user_ids)}",
        )
        return BreachReportResponse(
            notified_users=len(payload.affected_user_ids),
            audit_recorded=True,
        )
