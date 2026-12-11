from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class LLMRequest:
    system_prompt: str
    user_message: str
    conditions: list[str]
    allergies: list[str]
    temperature: float = 0.2


class LLMProviderProtocol(Protocol):
    """Interface for the wellness assistant LLM."""

    async def generate(self, request: LLMRequest) -> str: ...


class MockWellnessLLM:
    """Mock low-temperature general wellness responder."""

    async def generate(self, request: LLMRequest) -> str:
        msg = request.user_message.lower()
        if "water" in msg or "hydrat" in msg:
            return (
                "Staying well hydrated supports daily energy. Aim for regular sips of plain water "
                "throughout the day unless your doctor has advised a fluid limit."
            )
        if "sleep" in msg:
            return (
                "Consistent sleep and wake times, a cool dark room, and limiting screens "
                "30 minutes before bed can support better rest."
            )
        if "walk" in msg or "exercise" in msg or "activity" in msg:
            return (
                "Light to moderate daily movement such as a 20-30 minute walk at a comfortable "
                "pace is a great general wellness habit."
            )
        if "food" in msg or "diet" in msg or "eat" in msg or "protein" in msg:
            avoid = ", ".join(request.allergies) if request.allergies else "none recorded"
            return (
                "Focus on balanced home-cooked meals with vegetables, whole grains, and "
                f"appropriate portions while avoiding your recorded allergens ({avoid})."
            )
        return (
            "I can help with general wellness habits like hydration, sleep routines, "
            "balanced meals, and light physical activity."
        )


def get_llm_provider() -> LLMProviderProtocol:
    return MockWellnessLLM()
