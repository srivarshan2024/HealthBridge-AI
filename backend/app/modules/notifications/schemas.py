import uuid
from datetime import datetime

from pydantic import BaseModel


class NotificationItem(BaseModel):
    id: uuid.UUID
    channel: str
    event_type: str
    title: str
    body: str
    delivery_status: str
    created_at: datetime


class NotificationListResponse(BaseModel):
    items: list[NotificationItem]
