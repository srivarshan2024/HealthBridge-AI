import json
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import jwt
import pytest
import yaml
from app.core.config import Settings
from app.core.rate_limit import RateLimiter, get_rate_limiter
from app.core.security import TokenVerifier, get_token_verifier
from app.db.seed import DOC_1_ID, DOC_3_ID, PATIENT_IDS, seed_database
from app.db.session import Base, get_db
from app.main import create_app
from cryptography.hazmat.primitives.asymmetric import rsa
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine


def _make_jwt(
    private_key: Any,
    issuer: str,
    sub: str,
    roles: list[str],
    amr: list[str] | None = None,
) -> str:
    now = datetime.now(UTC)
    claims: dict[str, Any] = {
        "sub": sub,
        "iss": issuer,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=10)).timestamp()),
        "realm_access": {"roles": roles},
    }
    if amr is not None:
        claims["amr"] = amr
    return jwt.encode(claims, private_key, algorithm="RS256")


@pytest.fixture
async def stage10_ctx() -> dict[str, Any]:
    settings = Settings(ENVIRONMENT="test", DEMO_MODE=True)
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", future=True)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as seed_sess:
        await seed_database(seed_sess)

    priv_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    verifier = TokenVerifier(settings)
    verifier.set_override_public_key(priv_key.public_key())
    limiter = RateLimiter(settings.REDIS_URL, fallback_to_memory=True, use_memory_only=True)

    app = create_app(settings)

    async def override_db():  # type: ignore[no-untyped-def]
        async with factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_token_verifier] = lambda: verifier
    app.dependency_overrides[get_rate_limiter] = lambda: limiter

    yield {"app": app, "settings": settings, "priv_key": priv_key}
    await engine.dispose()


async def test_admin_endpoints_and_breach_report(stage10_ctx: dict[str, Any]) -> None:
    app = stage10_ctx["app"]
    priv = stage10_ctx["priv_key"]
    iss = stage10_ctx["settings"].KEYCLOAK_ISSUER

    admin_jwt = _make_jwt(priv, iss, "sub-admin-demo-01", ["admin"])
    doc1_jwt = _make_jwt(priv, iss, f"sub-{DOC_1_ID}", ["doctor"], amr=["totp"])
    pat1_jwt = _make_jwt(priv, iss, "sub-patient-demo-01", ["patient"])

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        # Non-admin forbidden
        forb = await ac.get(
            "/api/v1/admin/metrics", headers={"Authorization": f"Bearer {pat1_jwt}"}
        )
        assert forb.status_code == 403

        # Verification queue shows unverified DOC_3_ID
        queue = await ac.get(
            "/api/v1/admin/verification-queue",
            headers={"Authorization": f"Bearer {admin_jwt}"},
        )
        assert queue.status_code == 200
        assert any(d["doctor_id"] == str(DOC_3_ID) for d in queue.json()["items"])

        # Users list & suspend/reactivate
        users = await ac.get(
            "/api/v1/admin/users", headers={"Authorization": f"Bearer {admin_jwt}"}
        )
        assert users.status_code == 200
        assert len(users.json()["items"]) >= 5

        susp = await ac.patch(
            f"/api/v1/admin/users/{PATIENT_IDS[4]}/status",
            json={"status": "suspended"},
            headers={"Authorization": f"Bearer {admin_jwt}"},
        )
        assert susp.status_code == 200
        assert susp.json()["status"] == "suspended"

        # Create an emergency override as doctor, then review it as admin
        ov = await ac.post(
            "/api/v1/consents/emergency-override",
            json={
                "patient_id": str(PATIENT_IDS[0]),
                "reason_code": "ER_CRITICAL",
                "justification": "Emergency trauma admission",
            },
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )
        assert ov.status_code == 201
        ov_id = ov.json()["id"]

        ov_list = await ac.get(
            "/api/v1/admin/emergency-overrides",
            headers={"Authorization": f"Bearer {admin_jwt}"},
        )
        assert ov_list.status_code == 200
        assert any(o["id"] == ov_id for o in ov_list.json()["items"])

        ov_rev = await ac.post(
            f"/api/v1/admin/emergency-overrides/{ov_id}/review",
            json={"review_status": "approved"},
            headers={"Authorization": f"Bearer {admin_jwt}"},
        )
        assert ov_rev.status_code == 200
        assert ov_rev.json()["review_status"] == "approved"

        # Admin operational metrics
        metrics = await ac.get(
            "/api/v1/admin/metrics", headers={"Authorization": f"Bearer {admin_jwt}"}
        )
        assert metrics.status_code == 200
        assert metrics.json()["verified_doctors"] == 2
        assert metrics.json()["pending_doctors"] == 1

        # DPDP breach report workflow
        breach = await ac.post(
            "/api/v1/admin/breach-report",
            json={
                "summary": "Demo security drill notification for affected accounts.",
                "affected_user_ids": [str(PATIENT_IDS[0])],
            },
            headers={"Authorization": f"Bearer {admin_jwt}"},
        )
        assert breach.status_code == 200
        assert breach.json()["notified_users"] == 1
        assert breach.json()["audit_recorded"] is True


def test_grafana_k8s_and_argo_manifests_are_valid() -> None:
    root = Path(__file__).resolve().parent.parent
    dashboard = json.loads(
        (root / "deploy" / "grafana" / "healthbridge-dashboard.json").read_text(encoding="utf-8")
    )
    assert len(dashboard["panels"]) >= 8

    for yaml_path in (root / "deploy" / "k8s").glob("*.yaml"):
        doc = yaml.safe_load(yaml_path.read_text(encoding="utf-8"))
        assert "apiVersion" in doc and "kind" in doc

    argo = yaml.safe_load(
        (root / "deploy" / "argo" / "application.yaml").read_text(encoding="utf-8")
    )
    assert argo["kind"] == "Application"
