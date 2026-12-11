import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class WellnessChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    conversation_id: uuid.UUID | None = None


class WellnessChatResponse(BaseModel):
    conversation_id: uuid.UUID
    message_id: uuid.UUID
    reply: str
    guard_result: str
    flags_raised: list[str]
    suggest_appointment: bool


class AIMessageHistoryItem(BaseModel):
    id: uuid.UUID
    user_input: str
    assistant_output: str
    guard_result: str
    flags_raised: list[str]
    created_at: datetime


class AIConversationResponse(BaseModel):
    conversation_id: uuid.UUID
    messages: list[AIMessageHistoryItem]
