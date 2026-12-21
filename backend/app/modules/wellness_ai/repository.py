import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import AIConversation, AIMessage, Patient


class WellnessAIRepository:
    """Database access for AI wellness conversations and patient constraints."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_patient(self, patient_id: uuid.UUID) -> Patient | None:
        return await self._db.scalar(select(Patient).where(Patient.user_id == patient_id))

    async def get_or_create_conversation(
        self, patient_id: uuid.UUID, conversation_id: uuid.UUID | None
    ) -> AIConversation | None:
        if conversation_id is not None:
            return await self._db.scalar(
                select(AIConversation).where(
                    AIConversation.id == conversation_id,
                    AIConversation.patient_id == patient_id,
                )
            )
        conv = AIConversation(patient_id=patient_id)
        self._db.add(conv)
        await self._db.flush()
        return conv

    async def save_message(self, msg: AIMessage) -> AIMessage:
        self._db.add(msg)
        await self._db.commit()
        await self._db.refresh(msg)
        return msg

    async def list_messages(self, conversation_id: uuid.UUID) -> list[AIMessage]:
        rows = (
            await self._db.scalars(
                select(AIMessage)
                .where(AIMessage.conversation_id == conversation_id)
                .order_by(AIMessage.created_at.asc())
            )
        ).all()
        return list(rows)
