from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
import pytest
from app.core.config import Settings
from app.core.rate_limit import RateLimiter, get_rate_limiter
from app.core.security import TokenVerifier, get_token_verifier
from app.db.seed import DOC_1_ID, PATIENT_IDS, seed_database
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
async def stage8_ctx() -> dict[str, Any]:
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


async def test_appointments_double_booking_reschedule_cancel_and_notifications(
    stage8_ctx: dict[str, Any],
) -> None:
    app = stage8_ctx["app"]
    priv = stage8_ctx["priv_key"]
    iss = stage8_ctx["settings"].KEYCLOAK_ISSUER

    pat1_jwt = _make_jwt(priv, iss, "sub-patient-demo-01", ["patient"])
    pat2_jwt = _make_jwt(priv, iss, "sub-patient-demo-02", ["patient"])

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        slots = await ac.get(
            f"/api/v1/appointments/slots?doctor_id={DOC_1_ID}",
            headers={"Authorization": f"Bearer {pat1_jwt}"},
        )
        assert slots.status_code == 200
        chosen_slot = slots.json()["available_slots"][0]
        second_slot = slots.json()["available_slots"][1]

        booked = await ac.post(
            "/api/v1/appointments",
            json={"doctor_id": str(DOC_1_ID), "slot": chosen_slot, "appointment_type": "online"},
            headers={"Authorization": f"Bearer {pat1_jwt}"},
        )
        assert booked.status_code == 201
        appt_id = booked.json()["id"]

        # Double-booking same doctor+slot -> 409
        double_book = await ac.post(
            "/api/v1/appointments",
            json={"doctor_id": str(DOC_1_ID), "slot": chosen_slot, "appointment_type": "in_person"},
            headers={"Authorization": f"Bearer {pat2_jwt}"},
        )
        assert double_book.status_code == 409

        # Reschedule & cancel
        resched = await ac.post(
            f"/api/v1/appointments/{appt_id}/reschedule",
            json={"new_slot": second_slot},
            headers={"Authorization": f"Bearer {pat1_jwt}"},
        )
        assert resched.status_code == 200

        cancelled = await ac.post(
            f"/api/v1/appointments/{appt_id}/cancel",
            headers={"Authorization": f"Bearer {pat1_jwt}"},
        )
        assert cancelled.status_code == 200
        assert cancelled.json()["status"] == "cancelled"

        # Notification created for appointment booking
        notifs = await ac.get(
            "/api/v1/notifications", headers={"Authorization": f"Bearer {pat1_jwt}"}
        )
        assert notifs.status_code == 200
        assert any(n["event_type"] == "appointment_booked" for n in notifs.json()["items"])


async def test_daily_checkins_streak_summary_and_consent_gating(
    stage8_ctx: dict[str, Any],
) -> None:
    app = stage8_ctx["app"]
    priv = stage8_ctx["priv_key"]
    iss = stage8_ctx["settings"].KEYCLOAK_ISSUER

    pat1_jwt = _make_jwt(priv, iss, "sub-patient-demo-01", ["patient"])
    pat2_jwt = _make_jwt(priv, iss, "sub-patient-demo-02", ["patient"])
    doc1_jwt = _make_jwt(priv, iss, f"sub-{DOC_1_ID}", ["doctor"], amr=["totp"])
    doc2_jwt = _make_jwt(
        priv, iss, "sub-44444444-4444-4444-4444-444444444402", ["doctor"], amr=["totp"]
    )

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        # Patient 1 already has 7 days seeded (including today) -> duplicate today returns 409
        dup_ci = await ac.post(
            "/api/v1/checkins",
            json={"mood": "good", "took_medicine": True, "symptoms": []},
            headers={"Authorization": f"Bearer {pat1_jwt}"},
        )
        assert dup_ci.status_code == 409

        # Patient 1 summary shows 7-day streak
        sum1 = await ac.get(
            "/api/v1/checkins/summary", headers={"Authorization": f"Bearer {pat1_jwt}"}
        )
        assert sum1.status_code == 200
        assert sum1.json()["streak_days"] == 7

        # Patient 2 submits check-in with missed dose -> triggers alert
        ci2 = await ac.post(
            "/api/v1/checkins",
            json={"mood": "poor", "took_medicine": False, "symptoms": ["fatigue"]},
            headers={"Authorization": f"Bearer {pat2_jwt}"},
        )
        assert ci2.status_code == 201
        sum2 = await ac.get(
            "/api/v1/checkins/summary", headers={"Authorization": f"Bearer {pat2_jwt}"}
        )
        assert sum2.json()["missed_doses_last_7_days"] == 1
        assert len(sum2.json()["alerts"]) >= 1

        # Doctor 1 (has approved consent for Patient 1) can read summary; Doctor 2 cannot
        doc1_sum = await ac.get(
            f"/api/v1/checkins/summary?patient_id={PATIENT_IDS[0]}",
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )
        assert doc1_sum.status_code == 200

        doc2_sum = await ac.get(
            f"/api/v1/checkins/summary?patient_id={PATIENT_IDS[0]}",
            headers={"Authorization": f"Bearer {doc2_jwt}"},
        )
        assert doc2_sum.status_code == 403
