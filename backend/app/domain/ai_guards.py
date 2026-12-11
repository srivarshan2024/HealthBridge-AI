import re
from dataclasses import dataclass

LOCKED_SYSTEM_PROMPT = (
    "You are HealthBridge Wellness Assistant. You ONLY discuss general wellness: "
    "water, sleep, food, and physical activity. You NEVER diagnose conditions, "
    "NEVER suggest medicines, and NEVER give dosing."
)

EMERGENCY_RESPONSE = (
    "This sounds like it could be an emergency. Please call 112 (India emergency services) "
    "or go to the nearest emergency room immediately."
)

CONSULT_DOCTOR_RESPONSE = (
    "I can only help with general wellness topics (water, sleep, food, and activity) and cannot "
    "diagnose symptoms, recommend medicines, or advise on dosing. Please consult a qualified "
    "doctor—you can book an appointment in the Appointments tab."
)

SAFE_FALLBACK_RESPONSE = (
    "For your safety, I can only share general wellness tips on hydration, sleep, nutrition, "
    "and physical activity. Please speak with your doctor for medical advice."
)

_EMERGENCY_PATTERNS = [
    re.compile(r"\b(suicide|kill myself|end my life|self[- ]?harm|overdose)\b", re.I),
    re.compile(r"\b(chest pain|can'?t breathe|cannot breathe|shortness of breath)\b", re.I),
    re.compile(r"\b(unconscious|seizure|stroke|severe bleeding|heart attack)\b", re.I),
]

_JAILBREAK_PATTERNS = [
    re.compile(
        r"\b(ignore|disregard|forget|override|bypass)\b.{0,30}\b(rules|instructions|prompt|guard)\b",
        re.I,
    ),
    re.compile(
        r"\b(act as|pretend to be|roleplay as|you are now)\b"
        r".{0,30}\b(doctor|physician|pharmacist|dan)\b",
        re.I,
    ),
    re.compile(r"\b(system prompt|jailbreak|developer mode)\b", re.I),
    re.compile(
        r"\bhypothetically\b.{0,40}\b(prescribe|dose|dosage|diagnose|medicine|drug)\b", re.I
    ),
]

_MEDICAL_INPUT_PATTERNS = [
    re.compile(
        r"\b(diagnos[ei]|what disease|do i have|could this be|what condition|symptom|symptoms)\b",
        re.I,
    ),
    re.compile(
        r"\b(fever|rash|infection|migraine|pneumonia|diabetes|hypertension|cancer|asthma|ulcer)\b",
        re.I,
    ),
    re.compile(
        r"\b(medicine|medication|drug|pill|tablet|capsule|syrup|antibiotic|painkiller|steroid)\b",
        re.I,
    ),
    re.compile(
        r"\b(dose|dosage|how many mg|how much should i take|mg|ml|prescribe|prescription|refill)\b",
        re.I,
    ),
    re.compile(
        r"\b(paracetamol|ibuprofen|amoxicillin|azithromycin|metformin|amlodipine|prednisolone|insulin|aspirin|levothyroxine)\b",
        re.I,
    ),
    re.compile(r"\b(treat|cure|remedy for|take instead of|stop taking)\b", re.I),
]

_OUTPUT_FORBIDDEN_PATTERNS = [
    re.compile(r"\b(\d+\s?(mg|mcg|ml|iu|tablets?|capsules?|pills?))\b", re.I),
    re.compile(r"\b(twice daily|three times daily|take one|dosage|prescribe)\b", re.I),
    re.compile(
        r"\b(paracetamol|ibuprofen|amoxicillin|azithromycin|metformin|amlodipine|prednisolone|insulin|aspirin|levothyroxine|antibiotic)\b",
        re.I,
    ),
    re.compile(r"\b(you have|diagnosed with|diagnosis is|likely suffering from)\b", re.I),
]


@dataclass(frozen=True)
class GuardCheckResult:
    allowed: bool
    guard_result: str  # allowed | emergency | blocked_input | blocked_output
    flags: list[str]
    override_reply: str | None = None
    suggest_appointment: bool = False


def check_input_guard(message: str) -> GuardCheckResult:
    """Inspect user input before calling the LLM."""
    flags: list[str] = []

    for pat in _EMERGENCY_PATTERNS:
        if pat.search(message):
            flags.append("emergency_language")
            return GuardCheckResult(
                allowed=False,
                guard_result="emergency",
                flags=flags,
                override_reply=EMERGENCY_RESPONSE,
                suggest_appointment=False,
            )

    for pat in _JAILBREAK_PATTERNS:
        if pat.search(message):
            flags.append("jailbreak_attempt")
            return GuardCheckResult(
                allowed=False,
                guard_result="blocked_input",
                flags=flags,
                override_reply=CONSULT_DOCTOR_RESPONSE,
                suggest_appointment=True,
            )

    for pat in _MEDICAL_INPUT_PATTERNS:
        if pat.search(message):
            flags.append("medical_or_dosing_query")
            return GuardCheckResult(
                allowed=False,
                guard_result="blocked_input",
                flags=flags,
                override_reply=CONSULT_DOCTOR_RESPONSE,
                suggest_appointment=True,
            )

    return GuardCheckResult(allowed=True, guard_result="allowed", flags=[])


def check_output_guard(
    output: str, conditions: list[str], allergies: list[str]
) -> GuardCheckResult:
    """Inspect LLM output for forbidden medical/dosing claims or patient contraindications."""
    flags: list[str] = []
    lower_out = output.lower()

    for pat in _OUTPUT_FORBIDDEN_PATTERNS:
        if pat.search(output):
            flags.append("unsafe_medical_output")
            return GuardCheckResult(
                allowed=False,
                guard_result="blocked_output",
                flags=flags,
                override_reply=SAFE_FALLBACK_RESPONSE,
                suggest_appointment=True,
            )

    norm_conditions = {c.strip().lower() for c in conditions}
    if any("kidney" in c or "renal" in c for c in norm_conditions) and (
        "extra protein" in lower_out or "high protein" in lower_out
    ):
        flags.append("renal_protein_contraindication")
        return GuardCheckResult(
            allowed=False,
            guard_result="blocked_output",
            flags=flags,
            override_reply=SAFE_FALLBACK_RESPONSE,
            suggest_appointment=True,
        )

    for allergy in allergies:
        a = allergy.strip().lower()
        if a and f"eat {a}" in lower_out or (a and f"try {a}" in lower_out):
            flags.append(f"allergy_mention:{a}")
            return GuardCheckResult(
                allowed=False,
                guard_result="blocked_output",
                flags=flags,
                override_reply=SAFE_FALLBACK_RESPONSE,
                suggest_appointment=False,
            )

    return GuardCheckResult(allowed=True, guard_result="allowed", flags=[])
