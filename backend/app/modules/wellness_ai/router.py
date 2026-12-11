import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import require_roles
from app.db.session import get_db
from app.domain.policy import Actor, Role
from app.integrations.llm import LLMProviderProtocol, get_llm_provider
from app.modules.wellness_ai.repository import WellnessAIRepository
from app.modules.wellness_ai.schemas import (
    AIConversationResponse,
    WellnessChatRequest,
    WellnessChatResponse,
)
from app.modules.wellness_ai.service import WellnessAIService

router = APIRouter(prefix="/wellness-ai", tags=["Wellness AI"])


def _get_wellness_service(
    db: AsyncSession = Depends(get_db),
    llm: LLMProviderProtocol = Depends(get_llm_provider),
) -> WellnessAIService:
    return WellnessAIService(repo=WellnessAIRepository(db), llm=llm)


@router.post(
    "/chat",
    response_model=WellnessChatResponse,
    summary="Send a general wellness message to the guarded AI assistant",
)
async def wellness_chat(
    payload: WellnessChatRequest,
    actor: Actor = Depends(require_roles(Role.PATIENT)),
    service: WellnessAIService = Depends(_get_wellness_service),
) -> WellnessChatResponse:
    return await service.chat(actor, payload)


@router.get(
    "/conversations/{conversation_id}",
    response_model=AIConversationResponse,
    summary="Get logged AI wellness conversation history",
)
async def get_wellness_conversation(
    conversation_id: uuid.UUID,
    actor: Actor = Depends(require_roles(Role.PATIENT)),
    service: WellnessAIService = Depends(_get_wellness_service),
) -> AIConversationResponse:
    return await service.get_conversation(actor, conversation_id)
