from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class ABHAVerificationResult:
    valid: bool
    abha_number: str
    verified_name: str


@dataclass(frozen=True)
class AadhaarOTPResult:
    verified: bool
    reference_id: str


class ABDMGatewayProtocol(Protocol):
    """Interface for ABDM / ABHA & optional Aadhaar verification."""

    async def verify_abha(self, abha_number: str) -> ABHAVerificationResult: ...

    async def verify_aadhaar_otp(self, aadhaar_last4: str, otp: str) -> AadhaarOTPResult: ...


class MockABDMGateway:
    """Mock ABDM gateway for demo/test environments."""

    async def verify_abha(self, abha_number: str) -> ABHAVerificationResult:
        digits = "".join(ch for ch in abha_number if ch.isdigit())
        if len(digits) != 14:
            return ABHAVerificationResult(valid=False, abha_number=abha_number, verified_name="")
        return ABHAVerificationResult(
            valid=True,
            abha_number=abha_number,
            verified_name="Demo Verified Citizen",
        )

    async def verify_aadhaar_otp(self, aadhaar_last4: str, otp: str) -> AadhaarOTPResult:
        # Mock accepts 6-digit OTP "123456" for demo purposes; never stores raw Aadhaar
        valid = len(aadhaar_last4) == 4 and aadhaar_last4.isdigit() and otp == "123456"
        return AadhaarOTPResult(
            verified=valid, reference_id="mock-aadhaar-ref-001" if valid else ""
        )


def get_abdm_gateway() -> ABDMGatewayProtocol:
    return MockABDMGateway()
