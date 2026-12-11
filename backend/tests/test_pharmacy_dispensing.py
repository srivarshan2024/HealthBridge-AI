import asyncio
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
import pytest
from app.core.config import Settings
from app.core.rate_limit import RateLimiter, get_rate_limiter
from app.core.security import TokenVerifier, get_token_verifier
from app.db.models import DispenseLedger, Prescription, PrescriptionItem
from app.db.seed import DOC_1_ID, PATIENT_IDS, seed_database
from app.db.session import Base, get_db
from app.integrations.key_vault import MockKeyVault, canonical_prescription_bytes, get_key_vault
from app.main import create_app
from app.modules.prescriptions.service import build_signing_payload
from cryptography.hazmat.primitives.asymmetric import rsa
from httpx import ASGITransport, AsyncClient
from sqlalchemy import func, select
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
async def stage7_ctx(tmp_path: Any) -> dict[str, Any]:
    settings = Settings(ENVIRONMENT="test", DEMO_MODE=True)
    db_file = tmp_path / "stage7_test.db"
    engine = create_async_engine(f"sqlite+aiosqlite:///{db_file}", future=True)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as seed_sess:
        await seed_database(seed_sess)

    priv_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    verifier = TokenVerifier(settings)
    verifier.set_override_public_key(priv_key.public_key())
    limiter = RateLimiter(settings.REDIS_URL, fallback_to_memory=True, use_memory_only=True)
    vault = MockKeyVault()

    app = create_app(settings)

    async def override_db():  # type: ignore[no-untyped-def]
        async with factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_token_verifier] = lambda: verifier
    app.dependency_overrides[get_rate_limiter] = lambda: limiter
    app.dependency_overrides[get_key_vault] = lambda: vault

    yield {
        "app": app,
        "settings": settings,
        "priv_key": priv_key,
        "factory": factory,
        "vault": vault,
    }
    await engine.dispose()


async def test_pharmacy_verify_dispense_idempotency_and_negative_cases(
    stage7_ctx: dict[str, Any],
) -> None:
    app = stage7_ctx["app"]
    priv = stage7_ctx["priv_key"]
    iss = stage7_ctx["settings"].KEYCLOAK_ISSUER
    factory = stage7_ctx["factory"]

    doc_jwt = _make_jwt(priv, iss, f"sub-{DOC_1_ID}", ["doctor"], amr=["totp"])
    pharm_jwt = _make_jwt(priv, iss, "sub-pharm-demo-01", ["pharmacist"])
    pat_jwt = _make_jwt(priv, iss, "sub-patient-demo-02", ["patient"])

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        # Create & sign prescription (BD * 5 = 10)
        cr = await ac.post(
            "/api/v1/prescriptions",
            json={
                "patient_id": str(PATIENT_IDS[1]),
                "course_type": "short_course",
                "items": [{"drug_code": "AZIT500", "dose": "500mg", "frequency": "BD", "days": 5}],
            },
            headers={"Authorization": f"Bearer {doc_jwt}"},
        )
        rx_id = cr.json()["id"]
        item_id = cr.json()["items"][0]["id"]
        sg = await ac.post(
            f"/api/v1/prescriptions/{rx_id}/sign",
            headers={"Authorization": f"Bearer {doc_jwt}"},
        )
        qr_token = sg.json()["qr_token"]

        # Non-pharmacist cannot verify
        forb = await ac.post(
            "/api/v1/pharmacy/verify",
            json={"qr_token": qr_token},
            headers={"Authorization": f"Bearer {pat_jwt}"},
        )
        assert forb.status_code == 403

        # Tampered QR fails check #1
        bad_qr = await ac.post(
            "/api/v1/pharmacy/verify",
            json={"qr_token": "hbqr_tampered_token"},
            headers={"Authorization": f"Bearer {pharm_jwt}"},
        )
        assert bad_qr.status_code == 200
        assert bad_qr.json()["valid"] is False
        assert bad_qr.json()["reason"] == "INVALID_SIGNATURE"

        # Valid QR passes all 4 checks
        ok_qr = await ac.post(
            "/api/v1/pharmacy/verify",
            json={"qr_token": qr_token},
            headers={"Authorization": f"Bearer {pharm_jwt}"},
        )
        assert ok_qr.status_code == 200
        assert ok_qr.json()["valid"] is True
        assert ok_qr.json()["items"][0]["remaining_qty"] == 10

        # Missing Idempotency-Key -> 400
        no_idem = await ac.post(
            "/api/v1/pharmacy/dispense",
            json={"qr_token": qr_token, "item_id": item_id, "qty": 4},
            headers={"Authorization": f"Bearer {pharm_jwt}"},
        )
        assert no_idem.status_code == 400

        # First dispense (qty=4 -> partly_dispensed, remaining=6)
        d1 = await ac.post(
            "/api/v1/pharmacy/dispense",
            json={"qr_token": qr_token, "item_id": item_id, "qty": 4},
            headers={"Authorization": f"Bearer {pharm_jwt}", "Idempotency-Key": "idem-key-1"},
        )
        assert d1.status_code == 200
        assert d1.json()["remaining_qty"] == 6
        assert d1.json()["prescription_status"] == "partly_dispensed"

        # Replay same Idempotency-Key -> returns exact same ledger_id, does NOT double-dispense
        d1_replay = await ac.post(
            "/api/v1/pharmacy/dispense",
            json={"qr_token": qr_token, "item_id": item_id, "qty": 4},
            headers={"Authorization": f"Bearer {pharm_jwt}", "Idempotency-Key": "idem-key-1"},
        )
        assert d1_replay.status_code == 200
        assert d1_replay.json()["ledger_id"] == d1.json()["ledger_id"]
        assert d1_replay.json()["remaining_qty"] == 6

        # Requesting more than remaining (7 > 6) -> 409
        too_much = await ac.post(
            "/api/v1/pharmacy/dispense",
            json={"qr_token": qr_token, "item_id": item_id, "qty": 7},
            headers={"Authorization": f"Bearer {pharm_jwt}", "Idempotency-Key": "idem-key-2"},
        )
        assert too_much.status_code == 409

        # Complete remaining 6 -> status becomes completed
        d2 = await ac.post(
            "/api/v1/pharmacy/dispense",
            json={"qr_token": qr_token, "item_id": item_id, "qty": 6},
            headers={"Authorization": f"Bearer {pharm_jwt}", "Idempotency-Key": "idem-key-3"},
        )
        assert d2.status_code == 200
        assert d2.json()["remaining_qty"] == 0
        assert d2.json()["prescription_status"] == "completed"

        # Verify on completed prescription returns invalid
        verify_done = await ac.post(
            "/api/v1/pharmacy/verify",
            json={"qr_token": qr_token},
            headers={"Authorization": f"Bearer {pharm_jwt}"},
        )
        assert verify_done.json()["valid"] is False
        assert verify_done.json()["reason"] == "INVALID_STATUS:completed"

        # Local ledger shows the entries
        ledger = await ac.get(
            "/api/v1/pharmacy/ledger",
            headers={"Authorization": f"Bearer {pharm_jwt}"},
        )
        assert ledger.status_code == 200
        assert len(ledger.json()["items"]) >= 2

        # Clock-edge expiry test: create another rx and move valid_to to past
        cr2 = await ac.post(
            "/api/v1/prescriptions",
            json={
                "patient_id": str(PATIENT_IDS[1]),
                "course_type": "short_course",
                "items": [{"drug_code": "AZIT500", "dose": "500mg", "frequency": "OD", "days": 3}],
            },
            headers={"Authorization": f"Bearer {doc_jwt}"},
        )
        sg2 = await ac.post(
            f"/api/v1/prescriptions/{cr2.json()['id']}/sign",
            headers={"Authorization": f"Bearer {doc_jwt}"},
        )
        qr2 = sg2.json()["qr_token"]
        async with factory() as sess:
            from sqlalchemy.orm import selectinload

            rx2 = await sess.scalar(
                select(Prescription)
                .options(selectinload(Prescription.items))
                .where(Prescription.id == uuid.UUID(cr2.json()["id"]))
            )
            assert rx2 is not None
            rx2.valid_from = datetime.now(UTC) - timedelta(days=1)
            rx2.valid_to = datetime.now(UTC) - timedelta(seconds=1)
            rx2.signature = stage7_ctx["vault"].sign(
                DOC_1_ID, canonical_prescription_bytes(build_signing_payload(rx2))
            )
            await sess.commit()

        exp_verify = await ac.post(
            "/api/v1/pharmacy/verify",
            json={"qr_token": qr2},
            headers={"Authorization": f"Bearer {pharm_jwt}"},
        )
        assert exp_verify.json()["valid"] is False
        assert exp_verify.json()["reason"] == "PRESCRIPTION_EXPIRED"


async def test_50_concurrent_dispense_requests_never_oversell(
    stage7_ctx: dict[str, Any],
) -> None:
    app = stage7_ctx["app"]
    priv = stage7_ctx["priv_key"]
    iss = stage7_ctx["settings"].KEYCLOAK_ISSUER
    factory = stage7_ctx["factory"]

    class _NoopLimiter(RateLimiter):
        async def check(self, key: str, limit_spec: str) -> tuple[bool, int]:
            return True, 1

    app.dependency_overrides[get_rate_limiter] = lambda: _NoopLimiter(
        stage7_ctx["settings"].REDIS_URL, use_memory_only=True
    )

    doc_jwt = _make_jwt(priv, iss, f"sub-{DOC_1_ID}", ["doctor"], amr=["totp"])
    pharm_jwt = _make_jwt(priv, iss, "sub-pharm-demo-01", ["pharmacist"])

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        cr = await ac.post(
            "/api/v1/prescriptions",
            json={
                "patient_id": str(PATIENT_IDS[1]),
                "course_type": "short_course",
                "items": [{"drug_code": "AZIT500", "dose": "500mg", "frequency": "BD", "days": 5}],
            },
            headers={"Authorization": f"Bearer {doc_jwt}"},
        )
        item_id = cr.json()["items"][0]["id"]  # total_qty = 10
        sg = await ac.post(
            f"/api/v1/prescriptions/{cr.json()['id']}/sign",
            headers={"Authorization": f"Bearer {doc_jwt}"},
        )
        qr_token = sg.json()["qr_token"]

        async def _fire_one(idx: int) -> int:
            resp = await ac.post(
                "/api/v1/pharmacy/dispense",
                json={"qr_token": qr_token, "item_id": item_id, "qty": 1},
                headers={
                    "Authorization": f"Bearer {pharm_jwt}",
                    "Idempotency-Key": f"conc-key-{idx}",
                },
            )
            return resp.status_code

        statuses = await asyncio.gather(*[_fire_one(i) for i in range(50)])

    assert statuses.count(200) == 10
    assert statuses.count(409) == 40

    async with factory() as sess:
        item = await sess.scalar(
            select(PrescriptionItem).where(PrescriptionItem.id == uuid.UUID(item_id))
        )
        assert item is not None
        assert item.remaining_qty == 0

        ledger_total = await sess.scalar(
            select(func.sum(DispenseLedger.qty)).where(DispenseLedger.item_id == uuid.UUID(item_id))
        )
        assert ledger_total == 10
