from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
import pytest
from app.core.config import Settings
from app.core.rate_limit import RateLimiter, get_rate_limiter
from app.core.security import TokenVerifier, get_token_verifier
from app.db.seed import DOC_1_ID, DOC_2_ID, DOC_3_ID, PATIENT_IDS, seed_database
from app.db.session import Base, get_db
from app.integrations.hospital_adapter import RecordCache, get_record_cache
from app.main import create_app
from cryptography.hazmat.primitives.asymmetric import rsa
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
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
async def stage5_ctx() -> dict[str, Any]:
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

    app = create_app(settings)

    async def override_db():  # type: ignore[no-untyped-def]
        async with factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_token_verifier] = lambda: verifier
    app.dependency_overrides[get_rate_limiter] = lambda: limiter
    app.dependency_overrides[get_record_cache] = lambda: cache

    yield {
        "app": app,
        "settings": settings,
        "priv_key": priv_key,
        "factory": factory,
        "cache": cache,
    }
    await engine.dispose()


async def test_consent_lifecycle_immediate_revocation_and_audited_denial(
    stage5_ctx: dict[str, Any],
) -> None:
    app = stage5_ctx["app"]
    priv = stage5_ctx["priv_key"]
    iss = stage5_ctx["settings"].KEYCLOAK_ISSUER
    cache: RecordCache = stage5_ctx["cache"]

    pat2_jwt = _make_jwt(priv, iss, "sub-patient-demo-02", ["patient"])
    doc2_jwt = _make_jwt(priv, iss, f"sub-{DOC_2_ID}", ["doctor"], amr=["totp"])
    admin_jwt = _make_jwt(priv, iss, "sub-admin-demo-01", ["admin"])

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        # 1. Doctor 2 has no consent for Patient 2 -> 403 CONSENT_REQUIRED (and audited!)
        denied = await ac.get(
            f"/api/v1/records?patient_id={PATIENT_IDS[1]}",
            headers={"Authorization": f"Bearer {doc2_jwt}"},
        )
        assert denied.status_code == 403
        assert denied.json()["error"]["code"] == "CONSENT_REQUIRED"

        # 2. Doctor 2 requests consent
        req = await ac.post(
            "/api/v1/consents/requests",
            json={
                "patient_id": str(PATIENT_IDS[1]),
                "scope": "records:read",
                "purpose": "Cardiology consult",
                "duration_hours": 12,
            },
            headers={"Authorization": f"Bearer {doc2_jwt}"},
        )
        assert req.status_code == 201
        consent_id = req.json()["id"]

        # 3. Patient 2 approves -> external records cached
        dec = await ac.post(
            f"/api/v1/consents/{consent_id}/decide",
            json={"decision": "approved", "duration_hours": 6},
            headers={"Authorization": f"Bearer {pat2_jwt}"},
        )
        assert dec.status_code == 200
        assert dec.json()["status"] == "approved"
        assert await cache.get_records(PATIENT_IDS[1], DOC_2_ID) is not None

        # 4. Doctor 2 reads records -> succeeds and includes external hospital records
        allowed = await ac.get(
            f"/api/v1/records?patient_id={PATIENT_IDS[1]}",
            headers={"Authorization": f"Bearer {doc2_jwt}"},
        )
        assert allowed.status_code == 200
        sources = {item["source"] for item in allowed.json()["items"]}
        assert "platform" in sources
        assert "external_hospital" in sources

        # 5. Patient 2 revokes -> cache immediately purged, next read is 403
        rev = await ac.post(
            f"/api/v1/consents/{consent_id}/revoke",
            headers={"Authorization": f"Bearer {pat2_jwt}"},
        )
        assert rev.status_code == 200
        assert rev.json()["status"] == "revoked"
        assert await cache.get_records(PATIENT_IDS[1], DOC_2_ID) is None

        after_rev = await ac.get(
            f"/api/v1/records?patient_id={PATIENT_IDS[1]}",
            headers={"Authorization": f"Bearer {doc2_jwt}"},
        )
        assert after_rev.status_code == 403

        # 6. Patient 2 access history shows both denied and allowed accesses
        hist = await ac.get(
            "/api/v1/patients/me/access-history",
            headers={"Authorization": f"Bearer {pat2_jwt}"},
        )
        assert hist.status_code == 200
        actions = [item["action"] for item in hist.json()["items"]]
        assert "records.read.denied" in actions
        assert "records.read.allowed" in actions

        # 7. Admin verifies audit chain is intact
        verify = await ac.get(
            "/api/v1/audit/verify", headers={"Authorization": f"Bearer {admin_jwt}"}
        )
        assert verify.status_code == 200
        assert verify.json()["valid"] is True


async def test_emergency_override_fhir_ocr_and_audit_tamper_detection(
    stage5_ctx: dict[str, Any],
) -> None:
    app = stage5_ctx["app"]
    priv = stage5_ctx["priv_key"]
    iss = stage5_ctx["settings"].KEYCLOAK_ISSUER
    factory = stage5_ctx["factory"]

    pat3_jwt = _make_jwt(priv, iss, "sub-patient-demo-03", ["patient"])
    doc1_jwt = _make_jwt(priv, iss, f"sub-{DOC_1_ID}", ["doctor"], amr=["totp"])
    doc3_jwt = _make_jwt(priv, iss, f"sub-{DOC_3_ID}", ["doctor"], amr=["totp"])
    admin_jwt = _make_jwt(priv, iss, "sub-admin-demo-01", ["admin"])

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        # Unverified doctor cannot invoke emergency override or write records
        unverified_ov = await ac.post(
            "/api/v1/consents/emergency-override",
            json={
                "patient_id": str(PATIENT_IDS[2]),
                "reason_code": "ER_TRIAGE",
                "justification": "Patient unconscious in ER",
            },
            headers={"Authorization": f"Bearer {doc3_jwt}"},
        )
        assert unverified_ov.status_code == 403

        # Verified doctor invokes emergency override -> can read Patient 3 records
        ov = await ac.post(
            "/api/v1/consents/emergency-override",
            json={
                "patient_id": str(PATIENT_IDS[2]),
                "reason_code": "ER_TRIAGE",
                "justification": "Patient arrived unconscious in emergency ward",
            },
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )
        assert ov.status_code == 201

        read_ov = await ac.get(
            f"/api/v1/records?patient_id={PATIENT_IDS[2]}",
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )
        assert read_ov.status_code == 200

        # Invalid FHIR resource rejected
        bad_fhir = await ac.post(
            "/api/v1/records",
            json={"patient_id": str(PATIENT_IDS[2]), "fhir_resource": {"resourceType": "Unknown"}},
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )
        assert bad_fhir.status_code == 422

        # Valid FHIR DocumentReference accepted
        good_fhir = await ac.post(
            "/api/v1/records",
            json={
                "patient_id": str(PATIENT_IDS[2]),
                "fhir_resource": {
                    "resourceType": "DocumentReference",
                    "status": "current",
                    "description": "Emergency clinical note",
                    "content": [{"attachment": {"contentType": "text/plain", "title": "note.txt"}}],
                },
            },
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )
        assert good_fhir.status_code == 201

        # OCR pipeline: draft stays pending_review until doctor approves
        up = await ac.post(
            "/api/v1/records/upload-url",
            json={"filename": "lab.pdf", "content_type": "application/pdf", "size_bytes": 1024},
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )
        assert up.status_code == 200

        ocr_draft = await ac.post(
            "/api/v1/records/ocr-ingest",
            json={"patient_id": str(PATIENT_IDS[2]), "object_key": up.json()["object_key"]},
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )
        assert ocr_draft.status_code == 201
        assert ocr_draft.json()["status"] == "pending_review"
        draft_id = ocr_draft.json()["id"]

        # Patient does NOT see pending_review OCR draft yet
        pat_recs_before = await ac.get(
            "/api/v1/records", headers={"Authorization": f"Bearer {pat3_jwt}"}
        )
        assert all(r["id"] != draft_id for r in pat_recs_before.json()["items"])

        # Doctor approves draft -> now visible to patient
        approved = await ac.post(
            f"/api/v1/records/{draft_id}/approve",
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )
        assert approved.status_code == 200
        assert approved.json()["status"] == "final"

        pat_recs_after = await ac.get(
            "/api/v1/records", headers={"Authorization": f"Bearer {pat3_jwt}"}
        )
        assert any(r["id"] == draft_id for r in pat_recs_after.json()["items"])

        # Tamper with an audit_log row directly in DB -> /audit/verify detects it!
        async with factory() as sess:
            await sess.execute(
                text(
                    "UPDATE audit_log SET action = 'tampered.action' WHERE action = 'records.created'"
                )
            )
            await sess.commit()

        tamper_check = await ac.get(
            "/api/v1/audit/verify", headers={"Authorization": f"Bearer {admin_jwt}"}
        )
        assert tamper_check.status_code == 200
        assert tamper_check.json()["valid"] is False
        assert tamper_check.json()["broken_entry_id"] is not None


async def test_consent_denial_list_and_records_negative_cases(
    stage5_ctx: dict[str, Any],
) -> None:
    app = stage5_ctx["app"]
    priv = stage5_ctx["priv_key"]
    iss = stage5_ctx["settings"].KEYCLOAK_ISSUER

    pat4_jwt = _make_jwt(priv, iss, "sub-patient-demo-04", ["patient"])
    doc1_jwt = _make_jwt(priv, iss, f"sub-{DOC_1_ID}", ["doctor"], amr=["totp"])

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        req = await ac.post(
            "/api/v1/consents/requests",
            json={
                "patient_id": str(PATIENT_IDS[3]),
                "scope": "records:read:labs",
                "purpose": "Lab review",
                "duration_hours": 4,
            },
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )
        assert req.status_code == 201
        cid = req.json()["id"]

        listed = await ac.get("/api/v1/consents", headers={"Authorization": f"Bearer {pat4_jwt}"})
        assert listed.status_code == 200
        assert any(c["id"] == cid for c in listed.json()["items"])

        denied = await ac.post(
            f"/api/v1/consents/{cid}/decide",
            json={"decision": "denied", "duration_hours": 4},
            headers={"Authorization": f"Bearer {pat4_jwt}"},
        )
        assert denied.status_code == 200
        assert denied.json()["status"] == "denied"

        invalid_rev = await ac.post(
            f"/api/v1/consents/{cid}/revoke",
            headers={"Authorization": f"Bearer {pat4_jwt}"},
        )
        assert invalid_rev.status_code == 409

        missing_pid = await ac.get(
            "/api/v1/records", headers={"Authorization": f"Bearer {doc1_jwt}"}
        )
        assert missing_pid.status_code == 400

        bad_up = await ac.post(
            "/api/v1/records/upload-url",
            json={
                "filename": "run.exe",
                "content_type": "application/x-msdownload",
                "size_bytes": 100,
            },
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )
        assert bad_up.status_code == 422

        malware = await ac.post(
            "/api/v1/records/ocr-ingest",
            json={"patient_id": str(PATIENT_IDS[3]), "object_key": "uploads/eicar_test.pdf"},
            headers={"Authorization": f"Bearer {doc1_jwt}"},
        )
        assert malware.status_code == 422
        assert malware.json()["error"]["code"] == "MALWARE_DETECTED"
