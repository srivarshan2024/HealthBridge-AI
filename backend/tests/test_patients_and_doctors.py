from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
import pytest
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
async def stage4_ctx() -> dict[str, Any]:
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


async def test_patient_profile_and_privacy_preserving_abha_lookup(
    stage4_ctx: dict[str, Any],
) -> None:
    app = stage4_ctx["app"]
    priv = stage4_ctx["priv_key"]
    iss = stage4_ctx["settings"].KEYCLOAK_ISSUER

    pat_jwt = _make_jwt(priv, iss, "sub-patient-demo-01", ["patient"])
    doc_jwt = _make_jwt(priv, iss, f"sub-{DOC_1_ID}", ["doctor"], amr=["totp"])

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        me_resp = await ac.get(
            "/api/v1/patients/me", headers={"Authorization": f"Bearer {pat_jwt}"}
        )
        assert me_resp.status_code == 200
        assert me_resp.json()["abha_masked"] == "XX-XXXX-XXXX-0001"
        assert me_resp.json()["conditions"] == ["hypertension"]

        upd_resp = await ac.patch(
            "/api/v1/patients/me",
            json={"blood_group": "O-", "allergies": ["penicillin", "latex"]},
            headers={"Authorization": f"Bearer {pat_jwt}"},
        )
        assert upd_resp.status_code == 200
        assert upd_resp.json()["blood_group"] == "O-"
        assert upd_resp.json()["allergies"] == ["penicillin", "latex"]

        # Patient cannot call ABHA lookup
        pat_lookup = await ac.get(
            "/api/v1/patients/lookup?abha=99-0000-0000-0001",
            headers={"Authorization": f"Bearer {pat_jwt}"},
        )
        assert pat_lookup.status_code == 403

        # Doctor lookup returns ONLY initials + masked ABHA (no PHI)
        doc_lookup = await ac.get(
            "/api/v1/patients/lookup?abha=99-0000-0000-0001",
            headers={"Authorization": f"Bearer {doc_jwt}"},
        )
        assert doc_lookup.status_code == 200
        assert doc_lookup.json() == {
            "patient_id": str(PATIENT_IDS[0]),
            "initials": "A. D.",
            "abha_masked": "XX-XXXX-XXXX-0001",
        }


async def test_doctor_directory_pagination_and_admin_verification(
    stage4_ctx: dict[str, Any],
) -> None:
    app = stage4_ctx["app"]
    priv = stage4_ctx["priv_key"]
    iss = stage4_ctx["settings"].KEYCLOAK_ISSUER

    pat_jwt = _make_jwt(priv, iss, "sub-patient-demo-01", ["patient"])
    doc1_jwt = _make_jwt(priv, iss, f"sub-{DOC_1_ID}", ["doctor"], amr=["totp"])
    doc3_jwt = _make_jwt(priv, iss, f"sub-{DOC_3_ID}", ["doctor"], amr=["totp"])
    admin_jwt = _make_jwt(priv, iss, "sub-admin-demo-01", ["admin"])

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        doc3_me = await ac.get(
            "/api/v1/doctors/me", headers={"Authorization": f"Bearer {doc3_jwt}"}
        )
        assert doc3_me.status_code == 200
        assert doc3_me.json()["verified"] is False

        # Directory lists only the 2 verified doctors initially, cursor-paginated
        page1 = await ac.get(
            "/api/v1/doctors?limit=1", headers={"Authorization": f"Bearer {pat_jwt}"}
        )
        assert page1.status_code == 200
        assert len(page1.json()["items"]) == 1
        cursor = page1.json()["next_cursor"]
        assert cursor is not None

        page2 = await ac.get(
            f"/api/v1/doctors?limit=5&cursor={cursor}",
            headers={"Authorization": f"Bearer {pat_jwt}"},
        )
        assert page2.status_code == 200
        assert len(page2.json()["items"]) == 1
        assert page2.json()["next_cursor"] is None

        # Non-admin cannot verify doctor
        forbidden_verify = await ac.post(
            f"/api/v1/doctors/{DOC_3_ID}/verify",
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )
        assert forbidden_verify.status_code == 403

        # Admin verifies DOC_3_ID via mock NMC registry
        verify_resp = await ac.post(
            f"/api/v1/doctors/{DOC_3_ID}/verify",
            headers={"Authorization": f"Bearer {admin_jwt}"},
        )
        assert verify_resp.status_code == 200
        assert verify_resp.json()["verified"] is True
        assert verify_resp.json()["verification_source"] == "mock_nmc_registry"

        # Now all 3 doctors appear in verified directory
        all_docs = await ac.get(
            "/api/v1/doctors?limit=10", headers={"Authorization": f"Bearer {pat_jwt}"}
        )
        assert len(all_docs.json()["items"]) == 3
