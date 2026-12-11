import uuid

from fastapi import status

from app.core.errors import AppError
from app.db.models import Notification
from app.domain.policy import Action, Actor, ResourceContext, can
from app.modules.admin.repository import AdminRepository
from app.modules.admin.schemas import (
    AdminMetricsResponse,
    AdminUserItem,
    AdminUserListResponse,
    BreachReportRequest,
    BreachReportResponse,
    EmergencyOverrideItem,
    EmergencyOverrideListResponse,
    OverrideReviewRequest,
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
