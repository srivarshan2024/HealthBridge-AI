from app.core.config import Settings
from app.core.errors import AppError
from app.main import create_app
from fastapi import status
from httpx import ASGITransport, AsyncClient


async def test_standard_error_envelope_for_404_and_app_error() -> None:
    app = create_app(Settings(ENVIRONMENT="test"))

    @app.get("/_test/app-error")
    async def trigger_app_error() -> None:
        raise AppError(
            code="CONSENT_REQUIRED",
            message="Active patient consent is required",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        resp_404 = await ac.get("/does-not-exist", headers={"X-Request-ID": "req-123"})
        resp_app = await ac.get("/_test/app-error", headers={"X-Request-ID": "req-456"})

    assert resp_404.status_code == 404
    assert resp_404.json() == {
        "error": {
            "code": "NOT_FOUND",
            "message": "Not Found",
            "request_id": "req-123",
        }
    }

    assert resp_app.status_code == 403
    assert resp_app.json() == {
        "error": {
            "code": "CONSENT_REQUIRED",
            "message": "Active patient consent is required",
            "request_id": "req-456",
        }
    }


async def test_cors_allows_configured_origin_only() -> None:
    app = create_app(Settings(ENVIRONMENT="test", CORS_ORIGINS=["http://localhost:3000"]))
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        allowed = await ac.options(
            "/healthz",
            headers={
                "Origin": "http://localhost:3000",
                "Access-Control-Request-Method": "GET",
            },
        )
        blocked = await ac.options(
            "/healthz",
            headers={
                "Origin": "https://evil.example.com",
                "Access-Control-Request-Method": "GET",
            },
        )

    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:3000"
    assert "access-control-allow-origin" not in blocked.headers
