import pytest
from app.core.config import Settings
from app.main import create_app
from httpx import ASGITransport, AsyncClient


@pytest.fixture
def client() -> AsyncClient:
    app = create_app(Settings(ENVIRONMENT="test", DEMO_MODE=True, INTEGRATIONS_MODE="mock"))
    transport = ASGITransport(app=app)
    return AsyncClient(transport=transport, base_url="http://testserver")


async def test_healthz_returns_ok_and_demo_header(client: AsyncClient) -> None:
    async with client as ac:
        resp = await ac.get("/healthz")

    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["demo_mode"] is True
    assert resp.headers["X-Demo-Mode"] == "true"
    assert resp.headers["X-Content-Type-Options"] == "nosniff"
    assert resp.headers["X-Frame-Options"] == "DENY"
    assert "X-Request-ID" in resp.headers


async def test_readyz_returns_ready(client: AsyncClient) -> None:
    async with client as ac:
        resp = await ac.get("/readyz")

    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ready"
    assert body["checks"]["integrations_mode"] == "mock"


async def test_metrics_returns_prometheus_text(client: AsyncClient) -> None:
    async with client as ac:
        await ac.get("/healthz")
        resp = await ac.get("/metrics")

    assert resp.status_code == 200
    assert "healthbridge_http_requests_total" in resp.text
