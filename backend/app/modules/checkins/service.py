import uuid
from datetime import date, timedelta

from fastapi import status

from app.core.errors import AppError
from app.db.models import Checkin, Notification
from app.domain.policy import Action, Actor, ResourceContext, Role, can
from app.modules.checkins.repository import CheckinRepository
from app.modules.checkins.schemas import (
    CheckinCreateRequest,
    CheckinItemResponse,
    CheckinSummaryResponse,
)
from app.modules.consent.service import ConsentService


def _compute_streak(dates: list[date], today: date) -> int:
    date_set = set(dates)
    if today not in date_set and (today - timedelta(days=1)) not in date_set:
        return 0
    cursor = today if today in date_set else (today - timedelta(days=1))
    streak = 0
    while cursor in date_set:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


class CheckinService:
    """Business logic for daily check-ins, streak calculation, and worsening/missed-dose alerts."""

    def __init__(self, repo: CheckinRepository, consent_service: ConsentService) -> None:
        self._repo = repo
        self._consent = consent_service

    async def submit_checkin(
        self, actor: Actor, payload: CheckinCreateRequest
    ) -> CheckinItemResponse:
        if not can(
            actor,
            Action.CHECKIN_WRITE,
            ResourceContext("checkin", patient_id=actor.user_id),
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Only patients may submit daily check-ins",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        today = date.today()
        answers = {
            "mood": payload.mood,
            "took_medicine": payload.took_medicine,
            "symptoms": payload.symptoms,
        }
        notif: Notification | None = None
        if not payload.took_medicine or payload.mood in {"poor", "worse"}:
            notif = Notification(
                user_id=actor.user_id,
                channel="push",
                event_type="checkin_alert",
                title="Wellness Check-in Alert",
                body="Missed dose or worsening symptoms noted. Contact your doctor if needed.",
                delivery_status="sent",
            )

        created = await self._repo.create_checkin(
            Checkin(patient_id=actor.user_id, date=today, answers=answers),
            notif=notif,
        )
        if created is None:
            raise AppError(
                code="ALREADY_CHECKED_IN_TODAY",
                message="Daily check-in already submitted for today",
                status_code=status.HTTP_409_CONFLICT,
            )
        return CheckinItemResponse(
            date=created.date,
            mood=payload.mood,
            took_medicine=payload.took_medicine,
            symptoms=payload.symptoms,
        )

    async def get_summary(
        self, actor: Actor, patient_id: uuid.UUID | None = None
    ) -> CheckinSummaryResponse:
        target = actor.user_id if actor.role == Role.PATIENT else patient_id
        if target is None:
            raise AppError(
                code="PATIENT_ID_REQUIRED",
                message="patient_id query parameter is required",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        has_consent = False
        if actor.role == Role.DOCTOR:
            has_consent, _, _ = await self._consent.get_access_context(target, actor.user_id)

        if not can(
            actor,
            Action.CHECKIN_READ,
            ResourceContext("checkin", patient_id=target, has_active_consent=has_consent),
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Not authorized to read check-in summary",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        today = date.today()
        all_recent = await self._repo.list_recent(target, limit=30)
        streak = _compute_streak([c.date for c in all_recent], today)

        week_rows = await self._repo.list_since(target, today - timedelta(days=6))
        items = [
            CheckinItemResponse(
                date=c.date,
                mood=str(c.answers.get("mood", "okay")),
                took_medicine=bool(c.answers.get("took_medicine", True)),
                symptoms=list(c.answers.get("symptoms", [])),
            )
            for c in week_rows
        ]
        missed = sum(1 for i in items if not i.took_medicine)
        worsening = sum(1 for i in items if i.mood in {"poor", "worse"})
        alerts: list[str] = []
        if missed > 0:
            alerts.append(f"{missed} missed dose(s) in the last 7 days")
        if worsening >= 2:
            alerts.append("Worsening mood/symptom trend detected in the last 7 days")

        return CheckinSummaryResponse(
            streak_days=streak,
            total_last_7_days=len(items),
            missed_doses_last_7_days=missed,
            alerts=alerts,
            recent_checkins=items,
        )
