import base64
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
import pytest
from app.core.config import Settings
from app.core.rate_limit import RateLimiter, get_rate_limiter
from app.core.security import TokenVerifier, get_token_verifier
from app.db.models import Appointment, Notification, Prescription
from app.db.seed import DOC_1_ID, DOC_2_ID, PATIENT_IDS, seed_database
from app.db.session import Base, get_db
from app.integrations.hospital_adapter import RecordCache, get_record_cache
from app.integrations.key_vault import MockKeyVault, canonical_prescription_bytes, get_key_vault
from app.main import create_app
from app.modules.prescriptions.service import build_signing_payload
from app.workers.expiry import run_expiry_sweep
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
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
async def stage6_ctx() -> dict[str, Any]:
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
    cache = RecordCache(settings.REDIS_URL, use_memory_only=True)
    vault = MockKeyVault()

    app = create_app(settings)

    async def override_db():  # type: ignore[no-untyped-def]
        async with factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_token_verifier] = lambda: verifier
    app.dependency_overrides[get_rate_limiter] = lambda: limiter
    app.dependency_overrides[get_record_cache] = lambda: cache
    app.dependency_overrides[get_key_vault] = lambda: vault

    yield {
        "app": app,
        "settings": settings,
        "priv_key": priv_key,
        "factory": factory,
        "cache": cache,
    }
    await engine.dispose()


async def test_prescription_allergy_block_sign_verify_and_extend(
    stage6_ctx: dict[str, Any],
) -> None:
    app = stage6_ctx["app"]
    priv = stage6_ctx["priv_key"]
    iss = stage6_ctx["settings"].KEYCLOAK_ISSUER
    factory = stage6_ctx["factory"]

    doc1_jwt = _make_jwt(priv, iss, f"sub-{DOC_1_ID}", ["doctor"], amr=["totp"])
    doc2_jwt = _make_jwt(priv, iss, f"sub-{DOC_2_ID}", ["doctor"], amr=["totp"])
    pat2_jwt = _make_jwt(priv, iss, "sub-patient-demo-02", ["patient"])

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        # 1. Patient 1 has penicillin allergy -> AMOX500 blocked
        allergy_err = await ac.post(
            "/api/v1/prescriptions",
            json={
                "patient_id": str(PATIENT_IDS[0]),
                "course_type": "short_course",
                "items": [{"drug_code": "AMOX500", "dose": "500mg", "frequency": "TDS", "days": 5}],
            },
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )
        assert allergy_err.status_code == 422
        assert allergy_err.json()["error"]["code"] == "ALLERGY_CONFLICT"

        # 2. Create valid draft for Patient 2 (BD * 5 days = 10, short_course => 0 refills)
        created = await ac.post(
            "/api/v1/prescriptions",
            json={
                "patient_id": str(PATIENT_IDS[1]),
                "course_type": "short_course",
                "items": [
                    {
                        "drug_code": "AZIT500",
                        "dose": "500mg",
                        "frequency": "BD",
                        "days": 5,
                        "refills_allowed": 3,
                    }
                ],
            },
            headers={"Authorization": f"Bearer {doc2_jwt}"},
        )
        assert created.status_code == 201
        rx_data = created.json()
        assert rx_data["status"] == "draft"
        assert rx_data["items"][0]["total_qty"] == 10
        assert rx_data["items"][0]["refills_allowed"] == 0
        rx_id = rx_data["id"]

        # 3. Sign prescription -> active + Ed25519 signature + opaque qr_token
        signed = await ac.post(
            f"/api/v1/prescriptions/{rx_id}/sign",
            headers={"Authorization": f"Bearer {doc2_jwt}"},
        )
        assert signed.status_code == 200
        signed_data = signed.json()
        assert signed_data["status"] == "active"
        assert signed_data["signature"] is not None
        assert signed_data["qr_token"].startswith("hbqr_")

        # Verify Ed25519 signature using public key endpoint
        pub_resp = await ac.get(
            f"/api/v1/doctors/{DOC_2_ID}/public-key",
            headers={"Authorization": f"Bearer {pat2_jwt}"},
        )
        assert pub_resp.status_code == 200
        pub_key = serialization.load_pem_public_key(pub_resp.json()["public_key_pem"].encode())
        assert isinstance(pub_key, Ed25519PublicKey)

        import uuid as _uuid

        async with factory() as sess:
            from sqlalchemy.orm import selectinload

            rx_obj = await sess.scalar(
                select(Prescription)
                .options(selectinload(Prescription.items))
                .where(Prescription.id == _uuid.UUID(rx_id))
            )
            assert rx_obj is not None
            msg = canonical_prescription_bytes(build_signing_payload(rx_obj))
            pub_key.verify(base64.urlsafe_b64decode(signed_data["signature"]), msg)

        # 4. Extend using seeded online appointment for (PATIENT_IDS[1], DOC_2_ID)
        async with factory() as sess:
            appt = await sess.scalar(
                select(Appointment).where(
                    Appointment.patient_id == PATIENT_IDS[1],
                    Appointment.doctor_id == DOC_2_ID,
                    Appointment.appointment_type == "online",
                )
            )
            assert appt is not None
            appt_id = str(appt.id)

        extended = await ac.post(
            f"/api/v1/prescriptions/{rx_id}/extend",
            json={"appointment_id": appt_id, "extra_days": 3, "reason": "Symptoms persisting"},
            headers={"Authorization": f"Bearer {doc2_jwt}"},
        )
        assert extended.status_code == 200

        # 5. Revoke prescription
        revoked = await ac.post(
            f"/api/v1/prescriptions/{rx_id}/revoke",
            headers={"Authorization": f"Bearer {doc2_jwt}"},
        )
        assert revoked.status_code == 200
        assert revoked.json()["status"] == "revoked"


async def test_expiry_worker_handles_taper_required_and_regular_prescriptions(
    stage6_ctx: dict[str, Any],
) -> None:
    app = stage6_ctx["app"]
    priv = stage6_ctx["priv_key"]
    iss = stage6_ctx["settings"].KEYCLOAK_ISSUER
    factory = stage6_ctx["factory"]
    cache = stage6_ctx["cache"]

    doc1_jwt = _make_jwt(priv, iss, f"sub-{DOC_1_ID}", ["doctor"], amr=["totp"])

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        # Create and sign a taper_required prescription (PRED10) for Patient 4
        created = await ac.post(
            "/api/v1/prescriptions",
            json={
                "patient_id": str(PATIENT_IDS[3]),
                "course_type": "long_term",
                "items": [{"drug_code": "PRED10", "dose": "10mg", "frequency": "OD", "days": 5}],
            },
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )
        assert created.status_code == 201
        taper_rx_id = created.json()["id"]
        await ac.post(
            f"/api/v1/prescriptions/{taper_rx_id}/sign",
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )

    # Run expiry sweep 6 days in the future
    future_now = datetime.now(UTC) + timedelta(days=6)
    async with factory() as sess:
        summary = await run_expiry_sweep(sess, cache=cache, now=future_now)

    assert summary["taper_reviews"] >= 1
    assert summary["expired_prescriptions"] >= 1

    import uuid as _uuid

    async with factory() as sess:
        taper_rx = await sess.scalar(
            select(Prescription).where(Prescription.id == _uuid.UUID(taper_rx_id))
        )
        assert taper_rx is not None
        assert taper_rx.status == "needs_doctor_review"

        notifs = (
            await sess.scalars(
                select(Notification).where(Notification.event_type == "taper_review_needed")
            )
        ).all()
        assert len(notifs) == 2
