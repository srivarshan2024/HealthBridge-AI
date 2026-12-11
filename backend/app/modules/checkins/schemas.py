from datetime import date
from typing import Literal

from pydantic import BaseModel, Field


class CheckinCreateRequest(BaseModel):
    mood: Literal["good", "okay", "poor", "worse"]
    took_medicine: bool
    symptoms: list[str] = Field(default_factory=list, max_length=10)


class CheckinItemResponse(BaseModel):
    date: date
    mood: str
    took_medicine: bool
    symptoms: list[str]


class CheckinSummaryResponse(BaseModel):
    streak_days: int
    total_last_7_days: int
    missed_doses_last_7_days: int
    alerts: list[str]
    recent_checkins: list[CheckinItemResponse]
