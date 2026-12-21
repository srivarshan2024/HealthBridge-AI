from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class RegistryLookupResult:
    found: bool
    active: bool
    registry_id: str
    registered_name: str
    source: str


class DoctorRegistryProtocol(Protocol):
    """Interface for verifying doctor credentials against NMC/state medical registry."""

    async def verify_registration(self, registry_id: str) -> RegistryLookupResult: ...


class MockDoctorRegistry:
    """Mock medical registry for demo/test environments."""

    _REVOKED_IDS = frozenset({"NMC-DEMO-REVOKED"})

    async def verify_registration(self, registry_id: str) -> RegistryLookupResult:
        normalized = registry_id.strip().upper()
        if normalized in self._REVOKED_IDS or not normalized.startswith("NMC-DEMO-"):
            return RegistryLookupResult(
                found=False,
                active=False,
                registry_id=registry_id,
                registered_name="",
                source="mock_nmc_registry",
            )
        return RegistryLookupResult(
            found=True,
            active=True,
            registry_id=normalized,
            registered_name="Demo Registered Practitioner",
            source="mock_nmc_registry",
        )


def get_doctor_registry() -> DoctorRegistryProtocol:
    return MockDoctorRegistry()
