from typing import Any

from arq import cron
from arq.connections import RedisSettings

from app.core.config import get_settings
from app.core.logging import configure_logging, get_logger
from app.db.session import get_sessionmaker
from app.workers.expiry import run_expiry_sweep


async def startup(_ctx: dict[Any, Any]) -> None:
    """Initialize worker resources."""
    configure_logging()
    get_logger("app.workers").info("arq_worker_startup")


async def shutdown(_ctx: dict[Any, Any]) -> None:
    """Clean up worker resources."""
    get_logger("app.workers").info("arq_worker_shutdown")


async def expiry_cron_job(_ctx: dict[Any, Any]) -> dict[str, int]:
    """Periodic job expiring past-due prescriptions and consents."""
    factory = get_sessionmaker()
    async with factory() as session:
        summary = await run_expiry_sweep(session)
    get_logger("app.workers").info("expiry_sweep_completed", summary=summary)
    return summary


class WorkerSettings:
    """ARQ worker configuration."""

    on_startup = startup
    on_shutdown = shutdown
    cron_jobs = [
        cron(
            expiry_cron_job,  # type: ignore[arg-type]
            minute={0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55},
        )
    ]
    redis_settings = RedisSettings.from_dsn(get_settings().REDIS_URL)
