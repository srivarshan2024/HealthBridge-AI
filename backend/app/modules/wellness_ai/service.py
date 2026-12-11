import uuid

from fastapi import status
from prometheus_client import Counter

from app.core.errors import AppError
from app.db.models import AIMessage
from app.domain.ai_guards import (
    LOCKED_SYSTEM_PROMPT,
    check_input_guard,
    check_output_guard,
)
from app.domain.policy import Action, Actor, ResourceContext, can
from app.integrations.llm import LLMProviderProtocol, LLMRequest
from app.modules.wellness_ai.repository import WellnessAIRepository
from app.modules.wellness_ai.schemas import (
    AIConversationResponse,
    AIMessageHistoryItem,
    WellnessChatRequest,
    WellnessChatResponse,
)

AI_GUARD_BLOCKS = Counter(
    "healthbridge_ai_guard_blocks_total",
    "Total AI wellness assistant messages blocked by safety guards",
    ["stage"],
)


class WellnessAIService:
    """5-stage guarded wellness AI assistant (never diagnoses, prescribes, or doses)."""

    def __init__(self, repo: WellnessAIRepository, llm: LLMProviderProtocol) -> None:
        self._repo = repo
        self._llm = llm

    async def chat(self, actor: Actor, payload: WellnessChatRequest) -> WellnessChatResponse:
        if not can(
            actor,
            Action.AI_CHAT,
            ResourceContext("ai_message", patient_id=actor.user_id),
        ):
            raise AppError(
                code="FORBIDDEN",
                message="Only patients may use the wellness assistant",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        conv = await self._repo.get_or_create_conversation(actor.user_id, payload.conversation_id)
        if conv is None:
            raise AppError(
                code="CONVERSATION_NOT_FOUND",
                message="Conversation not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        # 1. Input guard
        in_guard = check_input_guard(payload.message)
        if not in_guard.allowed:
            AI_GUARD_BLOCKS.labels(stage=in_guard.guard_result).inc()
            reply = in_guard.override_reply or ""
            saved = await self._repo.save_message(
                AIMessage(
                    conversation_id=conv.id,
                    user_input=payload.message,
                    flags_raised=in_guard.flags,
                    assistant_output=reply,
                    guard_result=in_guard.guard_result,
                )
            )
            return WellnessChatResponse(
                conversation_id=conv.id,
                message_id=saved.id,
                reply=reply,
                guard_result=in_guard.guard_result,
                flags_raised=in_guard.flags,
                suggest_appointment=in_guard.suggest_appointment,
            )

        # 2. Patient context check (conditions & allergies as constraints)
        patient = await self._repo.get_patient(actor.user_id)
        conditions = list(patient.conditions) if patient is not None else []
        allergies = list(patient.allergies) if patient is not None else []

        # 3. Model call with locked system prompt & low temperature
        raw_output = await self._llm.generate(
            LLMRequest(
                system_prompt=LOCKED_SYSTEM_PROMPT,
                user_message=payload.message,
                conditions=conditions,
                allergies=allergies,
                temperature=0.2,
            )
        )

        # 4. Output guard
        out_guard = check_output_guard(raw_output, conditions=conditions, allergies=allergies)
        final_reply = raw_output
        guard_result = "allowed"
        flags = list(out_guard.flags)
        suggest_appt = False
        if not out_guard.allowed:
            AI_GUARD_BLOCKS.labels(stage=out_guard.guard_result).inc()
            final_reply = out_guard.override_reply or ""
            guard_result = out_guard.guard_result
            suggest_appt = out_guard.suggest_appointment

        # 5. Log full exchange
        saved = await self._repo.save_message(
            AIMessage(
                conversation_id=conv.id,
                user_input=payload.message,
                flags_raised=flags,
                assistant_output=final_reply,
                guard_result=guard_result,
            )
        )
        return WellnessChatResponse(
            conversation_id=conv.id,
            message_id=saved.id,
            reply=final_reply,
            guard_result=guard_result,
            flags_raised=flags,
            suggest_appointment=suggest_appt,
        )

    async def get_conversation(
        self, actor: Actor, conversation_id: uuid.UUID
    ) -> AIConversationResponse:
        conv = await self._repo.get_or_create_conversation(actor.user_id, conversation_id)
        if conv is None:
            raise AppError(
                code="CONVERSATION_NOT_FOUND",
                message="Conversation not found",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        msgs = await self._repo.list_messages(conv.id)
        return AIConversationResponse(
            conversation_id=conv.id,
            messages=[
                AIMessageHistoryItem(
                    id=m.id,
                    user_input=m.user_input,
                    assistant_output=m.assistant_output,
                    guard_result=m.guard_result,
                    flags_raised=list(m.flags_raised),
                    created_at=m.created_at,
                )
                for m in msgs
            ],
        )
