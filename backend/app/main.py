import time
import uuid
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Histogram, generate_latest

from app.core.config import Settings, get_settings
from app.core.errors import register_exception_handlers
from app.core.logging import configure_logging, get_logger, request_id_ctx, user_id_ctx
from app.modules.admin.router import router as admin_router
from app.modules.appointments.router import router as appointments_router
from app.modules.audit.router import router as audit_router
from app.modules.auth.router import router as auth_router
from app.modules.checkins.router import router as checkins_router
from app.modules.consent.router import router as consent_router
from app.modules.dispensing.router import router as dispensing_router
from app.modules.doctors.router import router as doctors_router
from app.modules.notifications.router import router as notifications_router
from app.modules.patients.router import router as patients_router
from app.modules.prescriptions.router import router as prescriptions_router
from app.modules.records.router import router as records_router
from app.modules.wellness_ai.router import router as wellness_ai_router

REQUEST_COUNT = Counter(
    "healthbridge_http_requests_total",
    "Total HTTP requests",
    ["method", "path", "status"],
)
REQUEST_LATENCY = Histogram(
    "healthbridge_http_request_duration_seconds",
    "HTTP request latency in seconds",
    ["method", "path"],
)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Application startup and shutdown lifecycle."""
    settings = get_settings()
    configure_logging()
    logger = get_logger("app.main")
    logger.info(
        "application_startup",
        app=settings.APP_NAME,
        version=settings.APP_VERSION,
        demo_mode=settings.DEMO_MODE,
        integrations_mode=settings.INTEGRATIONS_MODE,
    )
    yield
    logger.info("application_shutdown")


def create_app(settings: Settings | None = None) -> FastAPI:
    """Create and configure the FastAPI application."""
    cfg = settings or get_settings()

    app = FastAPI(
        title=cfg.APP_NAME,
        version=cfg.APP_VERSION,
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Idempotency-Key", "X-Request-ID"],
    )

    @app.middleware("http")
    async def request_context_and_security_middleware(
        request: Request,
        call_next: Callable[[Request], object],
    ) -> Response:
        req_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        tok_req = request_id_ctx.set(req_id)
        tok_user = user_id_ctx.set("-")
        start = time.perf_counter()

        try:
            response: Response = await call_next(request)  # type: ignore[misc]
        finally:
            elapsed = time.perf_counter() - start
            request_id_ctx.reset(tok_req)
            user_id_ctx.reset(tok_user)

        route = request.scope.get("route")
        path_label = route.path if route is not None else request.url.path
        REQUEST_COUNT.labels(request.method, path_label, str(response.status_code)).inc()
        REQUEST_LATENCY.labels(request.method, path_label).observe(elapsed)

        response.headers["X-Request-ID"] = req_id
        if cfg.DEMO_MODE:
            response.headers["X-Demo-Mode"] = "true"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"
        return response

    register_exception_handlers(app)

    @app.get("/healthz", tags=["Health"], summary="Liveness probe")
    async def healthz() -> dict[str, object]:
        return {
            "status": "ok",
            "service": cfg.APP_NAME,
            "version": cfg.APP_VERSION,
            "demo_mode": cfg.DEMO_MODE,
        }

    @app.get("/readyz", tags=["Health"], summary="Readiness probe")
    async def readyz() -> JSONResponse:
        # Stage 1 baseline: expanded in Stage 2/3 to probe Postgres & Redis
        checks = {
            "app": "ok",
            "integrations_mode": cfg.INTEGRATIONS_MODE,
        }
        return JSONResponse(status_code=200, content={"status": "ready", "checks": checks})

    @app.get("/metrics", tags=["Observability"], summary="Prometheus metrics")
    async def metrics() -> PlainTextResponse:
        return PlainTextResponse(
            content=generate_latest().decode("utf-8"),
            media_type=CONTENT_TYPE_LATEST,
        )

    app.include_router(auth_router, prefix=cfg.API_V1_PREFIX)
    app.include_router(patients_router, prefix=cfg.API_V1_PREFIX)
    app.include_router(doctors_router, prefix=cfg.API_V1_PREFIX)
    app.include_router(audit_router, prefix=cfg.API_V1_PREFIX)
    app.include_router(consent_router, prefix=cfg.API_V1_PREFIX)
    app.include_router(records_router, prefix=cfg.API_V1_PREFIX)
    app.include_router(prescriptions_router, prefix=cfg.API_V1_PREFIX)
    app.include_router(dispensing_router, prefix=cfg.API_V1_PREFIX)
    app.include_router(appointments_router, prefix=cfg.API_V1_PREFIX)
    app.include_router(checkins_router, prefix=cfg.API_V1_PREFIX)
    app.include_router(notifications_router, prefix=cfg.API_V1_PREFIX)
    app.include_router(wellness_ai_router, prefix=cfg.API_V1_PREFIX)
    app.include_router(admin_router, prefix=cfg.API_V1_PREFIX)

    return app


app = create_app()
