import time
from collections import defaultdict
from collections.abc import Callable, Coroutine
from typing import Any

import redis.asyncio as aioredis
from fastapi import Depends, Request, Response, status

from app.core.config import Settings, get_settings
from app.core.errors import AppError


def _parse_limit(spec: str) -> tuple[int, int]:
    """Parse '<count>/<unit>' (e.g. '10/minute') into (limit, window_seconds)."""
    count_str, unit = spec.strip().split("/", 1)
    count = int(count_str)
    unit_map = {"second": 1, "minute": 60, "hour": 3600}
    window = unit_map.get(unit.lower(), 60)
    return count, window


class RateLimiter:
    """Redis-backed fixed-window rate limiter with in-memory fallback for tests."""

    def __init__(
        self,
        redis_url: str,
        fallback_to_memory: bool = False,
        use_memory_only: bool = False,
    ) -> None:
        self._redis_url = redis_url
        self._fallback_to_memory = fallback_to_memory
        self._use_memory_only = use_memory_only
        self._redis: aioredis.Redis | None = None
        self._mem_buckets: dict[str, tuple[int, float]] = defaultdict(lambda: (0, 0.0))

    async def _get_redis(self) -> aioredis.Redis:
        if self._redis is None:
            self._redis = aioredis.from_url(  # type: ignore[no-untyped-call]
                self._redis_url,
                decode_responses=True,
                socket_connect_timeout=0.5,
            )
        return self._redis

    async def check(self, key: str, limit_spec: str) -> tuple[bool, int]:
        """Return (allowed, retry_after_seconds)."""
        limit, window = _parse_limit(limit_spec)
        now = time.time()
        bucket_id = int(now // window)
        full_key = f"rl:{key}:{bucket_id}"
        retry_after = max(1, int((bucket_id + 1) * window - now))

        if not self._use_memory_only:
            try:
                client = await self._get_redis()
                current = await client.incr(full_key)
                if current == 1:
                    await client.expire(full_key, window)
                return current <= limit, retry_after
            except Exception:
                if not self._fallback_to_memory:
                    raise

        count, exp = self._mem_buckets[full_key]
        if now > exp:
            count = 0
        count += 1
        self._mem_buckets[full_key] = (count, now + window)
        return count <= limit, retry_after

    def reset_memory(self) -> None:
        """Clear in-memory buckets (useful in tests)."""
        self._mem_buckets.clear()


_limiter_singleton: RateLimiter | None = None


def get_rate_limiter(settings: Settings = Depends(get_settings)) -> RateLimiter:
    global _limiter_singleton
    if _limiter_singleton is None:
        _limiter_singleton = RateLimiter(
            redis_url=settings.REDIS_URL,
            fallback_to_memory=(settings.ENVIRONMENT in {"test", "development"}),
        )
    return _limiter_singleton


def rate_limit(
    bucket: str,
    limit_spec: str,
) -> Callable[..., Coroutine[Any, Any, None]]:
    """FastAPI dependency enforcing per-IP (or per-actor) rate limits."""

    async def _dependency(
        request: Request,
        response: Response,
        limiter: RateLimiter = Depends(get_rate_limiter),
    ) -> None:
        client_ip = request.client.host if request.client else "unknown"
        key = f"{bucket}:{client_ip}"
        allowed, retry_after = await limiter.check(key, limit_spec)
        if not allowed:
            response.headers["Retry-After"] = str(retry_after)
            raise AppError(
                code="RATE_LIMITED",
                message="Too many requests. Please retry later.",
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                details={"retry_after_seconds": retry_after},
            )

    return _dependency
