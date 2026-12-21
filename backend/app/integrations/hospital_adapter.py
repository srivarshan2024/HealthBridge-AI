import json
import uuid
from typing import Any, Protocol

import redis.asyncio as aioredis

from app.core.config import Settings, get_settings
from app.core.logging import get_logger

_logger = get_logger("app.integrations.hospital_adapter")


class HospitalAdapterProtocol(Protocol):
    """Interface for fetching past FHIR R4 records on demand from originating hospitals."""

    async def fetch_patient_records(
        self, patient_id: uuid.UUID, scope: str
    ) -> list[dict[str, Any]]: ...


class MockHospitalAdapter:
    """Mock hospital adapter returning sample FHIR R4 resources on demand."""

    async def fetch_patient_records(
        self, patient_id: uuid.UUID, scope: str
    ) -> list[dict[str, Any]]:
        resources: list[dict[str, Any]] = [
            {
                "resourceType": "Observation",
                "id": f"ext-obs-{patient_id}",
                "status": "final",
                "code": {"text": "Hemoglobin A1c (External Hospital)"},
                "subject": {"reference": f"Patient/{patient_id}"},
                "valueQuantity": {"value": 6.4, "unit": "%"},
            },
            {
                "resourceType": "DiagnosticReport",
                "id": f"ext-diag-{patient_id}",
                "status": "final",
                "code": {"text": "Complete Blood Count (External Hospital)"},
                "subject": {"reference": f"Patient/{patient_id}"},
            },
        ]
        if scope == "records:read:labs":
            return [
                r for r in resources if r["resourceType"] in {"Observation", "DiagnosticReport"}
            ]
        return resources


class RecordCache:
    """Short-lived Redis cache for fetched hospital FHIR records (TTL <= consent valid_to)."""

    def __init__(self, redis_url: str, use_memory_only: bool = False) -> None:
        self._redis_url = redis_url
        self._use_memory_only = use_memory_only
        self._redis: aioredis.Redis | None = None
        self._mem: dict[str, list[dict[str, Any]]] = {}

    def _key(self, patient_id: uuid.UUID, requester_id: uuid.UUID) -> str:
        return f"consent_records:{patient_id}:{requester_id}"

    async def _get_redis(self) -> aioredis.Redis:
        if self._redis is None:
            self._redis = aioredis.from_url(  # type: ignore[no-untyped-call]
                self._redis_url, decode_responses=True, socket_connect_timeout=0.5
            )
        return self._redis

    async def set_records(
        self,
        patient_id: uuid.UUID,
        requester_id: uuid.UUID,
        records: list[dict[str, Any]],
        ttl_seconds: int,
    ) -> None:
        if ttl_seconds <= 0:
            return
        key = self._key(patient_id, requester_id)
        if not self._use_memory_only:
            try:
                client = await self._get_redis()
                await client.setex(key, ttl_seconds, json.dumps(records))
                return
            except Exception:
                _logger.warning("record_cache_redis_error")
        self._mem[key] = records

    async def get_records(
        self, patient_id: uuid.UUID, requester_id: uuid.UUID
    ) -> list[dict[str, Any]] | None:
        key = self._key(patient_id, requester_id)
        if not self._use_memory_only:
            try:
                client = await self._get_redis()
                raw = await client.get(key)
                if raw is not None:
                    data: list[dict[str, Any]] = json.loads(raw)
                    return data
                return None
            except Exception:
                _logger.warning("record_cache_redis_error")
        return self._mem.get(key)

    async def invalidate(self, patient_id: uuid.UUID, requester_id: uuid.UUID) -> None:
        key = self._key(patient_id, requester_id)
        self._mem.pop(key, None)
        if not self._use_memory_only:
            try:
                client = await self._get_redis()
                await client.delete(key)
            except Exception:
                _logger.warning("record_cache_redis_error")


_record_cache_singleton: RecordCache | None = None


def get_hospital_adapter() -> HospitalAdapterProtocol:
    return MockHospitalAdapter()


def get_record_cache() -> RecordCache:
    global _record_cache_singleton
    if _record_cache_singleton is None:
        settings: Settings = get_settings()
        _record_cache_singleton = RecordCache(
            redis_url=settings.REDIS_URL,
            use_memory_only=(settings.ENVIRONMENT == "test"),
        )
    return _record_cache_singleton
