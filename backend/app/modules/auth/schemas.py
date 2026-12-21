import uuid
from datetime import date

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=6, max_length=128)
    totp: str | None = Field(default=None, min_length=6, max_length=8)


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"  # noqa: S105
    expires_in: int = 900
    role: str = ""
    name: str = ""


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=16, max_length=512)


class LogoutRequest(BaseModel):
    refresh_token: str = Field(min_length=16, max_length=512)


class SignupRequest(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    email: str | None = Field(default=None, min_length=3, max_length=254)
    password: str | None = Field(default=None, min_length=8, max_length=128)
    phone: str = Field(min_length=10, max_length=20)
    abha_number: str = Field(min_length=14, max_length=20)
    date_of_birth: date
    blood_group: str | None = Field(default=None, max_length=16)
    aadhaar_last4: str | None = Field(default=None, min_length=4, max_length=4)
    aadhaar_otp: str | None = Field(default=None, min_length=6, max_length=6)


class SignupResponse(BaseModel):
    user_id: uuid.UUID
    role: str
    abha_masked: str
    aadhaar_verified: bool


class MeResponse(BaseModel):
    user_id: uuid.UUID
    role: str
    name: str
    abha_masked: str | None
    aadhaar_verified: bool
    mfa_verified: bool
    is_verified_doctor: bool
    pharmacy_id: uuid.UUID | None
    status: str
