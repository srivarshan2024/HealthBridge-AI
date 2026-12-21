from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_actor
from app.db.models import Notification
from app.db.session import get_db
from app.domain.policy import Actor
from app.modules.notifications.schemas import NotificationItem, NotificationListResponse

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get(
    "",
    response_model=NotificationListResponse,
    summary="List notifications for the current user",
)
async def list_my_notifications(
    actor: Actor = Depends(get_current_actor),
    db: AsyncSession = Depends(get_db),
) -> NotificationListResponse:
    rows = (
        await db.scalars(
            select(Notification)
            .where(Notification.user_id == actor.user_id)
            .order_by(Notification.created_at.desc())
            .limit(50)
        )
    ).all()
    return NotificationListResponse(
        items=[
            NotificationItem(
                id=n.id,
                channel=n.channel,
                event_type=n.event_type,
                title=n.title,
                body=n.body,
                delivery_status=n.delivery_status,
                created_at=n.created_at,
            )
            for n in rows
        ]
    )
