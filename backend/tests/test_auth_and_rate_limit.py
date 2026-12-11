from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
import pytest
from app.core.config import Settings
from app.core.rate_limit import RateLimiter, get_rate_limiter
from app.core.security import TokenVerifier, get_current_actor, get_token_verifier
from app.db.seed import DOC_1_ID, PATIENT_IDS, seed_database
from app.db.session import Base, get_db
from app.main import create_app
from app.modules.auth.service import AuthService
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.routing import APIRoute
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine


def _generate_rsa_pair() -> tuple[Any, Any]:
    priv = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    return priv, priv.public_key()


def _make_jwt(
    private_key: Any,
    issuer: str,
    sub: str,
    roles: list[str],
    acr: str | None = None,
    amr: list[str] | None = None,
    exp_delta: timedelta = timedelta(minutes=10),
) -> str:
    now = datetime.now(UTC)
    claims: dict[str, Any] = {
        "sub": sub,
        "iss": issuer,
        "iat": int(now.timestamp()),
        "exp": int((now + exp_delta).timestamp()),
        "realm_access": {"roles": roles},
    }
    if acr is not None:
        claims["acr"] = acr
    if amr is not None:
        claims["amr"] = amr
    return jwt.encode(claims, private_key, algorithm="RS256")


@pytest.fixture
async def test_ctx() -> dict[str, Any]:
    settings = Settings(ENVIRONMENT="test", DEMO_MODE=True)
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", future=True)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as seed_sess:
        await seed_database(seed_sess)

    priv_key, pub_key = _generate_rsa_pair()
    verifier = TokenVerifier(settings)
    verifier.set_override_public_key(pub_key)
    limiter = RateLimiter(settings.REDIS_URL, fallback_to_memory=True, use_memory_only=True)

    app = create_app(settings)

    async def override_db():  # type: ignore[no-untyped-def]
        async with factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_token_verifier] = lambda: verifier
    app.dependency_overrides[get_rate_limiter] = lambda: limiter

    yield {
        "app": app,
        "settings": settings,
        "priv_key": priv_key,
        "factory": factory,
        "limiter": limiter,
    }
    await engine.dispose()


def _collect_dep_calls(dependant: Any) -> set[Any]:
    calls: set[Any] = set()
    if dependant.call is not None:
        calls.add(dependant.call)
    for sub in dependant.dependencies:
        calls.update(_collect_dep_calls(sub))
    return calls


def test_every_non_public_route_has_explicit_auth_dependency() -> None:
    app = create_app(Settings(ENVIRONMENT="test"))
    public_allowlist = {
        "/healthz",
        "/readyz",
        "/metrics",
        "/docs",
        "/docs/oauth2-redirect",
        "/redoc",
        "/openapi.json",
        "/api/v1/auth/login",
        "/api/v1/auth/signup",
        "/api/v1/auth/refresh",
    }
    missing_auth: list[str] = []
    for route in app.routes:
        if not isinstance(route, APIRoute):
            continue
        if route.path in public_allowlist:
            continue
        deps = _collect_dep_calls(route.dependant)
        if get_current_actor not in deps:
            missing_auth.append(f"{','.join(route.methods)} {route.path}")

    assert not missing_auth, f"Routes missing explicit auth dependency: {missing_auth}"


async def test_me_endpoint_enforces_jwt_and_doctor_mfa(test_ctx: dict[str, Any]) -> None:
    app = test_ctx["app"]
    priv = test_ctx["priv_key"]
    iss = test_ctx["settings"].KEYCLOAK_ISSUER

    patient_tok = _make_jwt(priv, iss, "sub-patient-demo-01", ["patient"])
    doc_no_mfa = _make_jwt(priv, iss, f"sub-{DOC_1_ID}", ["doctor"])
    doc_with_mfa = _make_jwt(priv, iss, f"sub-{DOC_1_ID}", ["doctor"], amr=["pwd", "totp"])
    expired_tok = _make_jwt(
        priv, iss, "sub-patient-demo-01", ["patient"], exp_delta=timedelta(minutes=-1)
    )

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        unauth = await ac.get("/api/v1/me")
        assert unauth.status_code == 401

        exp_resp = await ac.get("/api/v1/me", headers={"Authorization": f"Bearer {expired_tok}"})
        assert exp_resp.status_code == 401
        assert exp_resp.json()["error"]["code"] == "TOKEN_EXPIRED"

        no_mfa_resp = await ac.get("/api/v1/me", headers={"Authorization": f"Bearer {doc_no_mfa}"})
        assert no_mfa_resp.status_code == 403
        assert no_mfa_resp.json()["error"]["code"] == "MFA_REQUIRED"

        pat_resp = await ac.get("/api/v1/me", headers={"Authorization": f"Bearer {patient_tok}"})
        assert pat_resp.status_code == 200
        assert pat_resp.json()["user_id"] == str(PATIENT_IDS[0])
        assert pat_resp.json()["role"] == "patient"

        doc_resp = await ac.get("/api/v1/me", headers={"Authorization": f"Bearer {doc_with_mfa}"})
        assert doc_resp.status_code == 200
        assert doc_resp.json()["mfa_verified"] is True
        assert doc_resp.json()["is_verified_doctor"] is True


async def test_signup_refresh_logout_and_rate_limit(test_ctx: dict[str, Any]) -> None:
    app = test_ctx["app"]
    priv = test_ctx["priv_key"]
    iss = test_ctx["settings"].KEYCLOAK_ISSUER
    factory = test_ctx["factory"]

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        # 1. Signup with valid ABHA + Aadhaar OTP
        signup_resp = await ac.post(
            "/api/v1/auth/signup",
            json={
                "name": "Neha New Demo",
                "phone": "+919811112222",
                "abha_number": "99-0000-0000-0099",
                "date_of_birth": "1994-03-15",
                "blood_group": "B+",
                "aadhaar_last4": "4321",
                "aadhaar_otp": "123456",
            },
        )
        assert signup_resp.status_code == 201
        body = signup_resp.json()
        assert body["abha_masked"] == "XX-XXXX-XXXX-0099"
        assert body["aadhaar_verified"] is True

        # 2. Duplicate ABHA -> 409
        dup_resp = await ac.post(
            "/api/v1/auth/signup",
            json={
                "name": "Neha Dup",
                "phone": "+919811112222",
                "abha_number": "99-0000-0000-0099",
                "date_of_birth": "1994-03-15",
            },
        )
        assert dup_resp.status_code == 409

        # 3. Refresh + Logout lifecycle
        async with factory() as sess:
            from app.integrations.abdm_gateway import get_abdm_gateway

            auth_svc = AuthService(sess, test_ctx["settings"], get_abdm_gateway())
            tok = await auth_svc.issue_refresh_session(PATIENT_IDS[0], "access-1")

        ref_resp = await ac.post("/api/v1/auth/refresh", json={"refresh_token": tok.refresh_token})
        assert ref_resp.status_code == 200
        new_refresh = ref_resp.json()["refresh_token"]
        assert new_refresh != tok.refresh_token

        # Old refresh token is now revoked
        replay_resp = await ac.post(
            "/api/v1/auth/refresh", json={"refresh_token": tok.refresh_token}
        )
        assert replay_resp.status_code == 401

        # Logout revokes the new refresh token
        pat_jwt = _make_jwt(priv, iss, "sub-patient-demo-01", ["patient"])
        logout_resp = await ac.post(
            "/api/v1/auth/logout",
            json={"refresh_token": new_refresh},
            headers={"Authorization": f"Bearer {pat_jwt}"},
        )
        assert logout_resp.status_code == 204

        after_logout = await ac.post("/api/v1/auth/refresh", json={"refresh_token": new_refresh})
        assert after_logout.status_code == 401

        # 4. Rate limit enforcement (10/minute on auth_refresh)
        test_ctx["limiter"].reset_memory()
        statuses: list[int] = []
        for _ in range(11):
            r = await ac.post("/api/v1/auth/refresh", json={"refresh_token": "x" * 20})
            statuses.append(r.status_code)
        assert statuses[-1] == 429


async def test_email_password_and_doctor_totp_login_issues_jwt(test_ctx: dict[str, Any]) -> None:
    import base64
    import hashlib
    import hmac
    import struct
    import time

    app = test_ctx["app"]
    app.dependency_overrides.pop(get_token_verifier, None)

    key = base64.b32decode("JBSWY3DPEHPK3PXP")
    msg = struct.pack(">Q", int(time.time() // 30))
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    pos = digest[-1] & 0x0F
    totp_code = f"{(struct.unpack('>I', digest[pos : pos + 4])[0] & 0x7FFFFFFF) % 1_000_000:06d}"

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        bad_pw = await ac.post(
            "/api/v1/auth/login",
            json={"email": "patient1@healthbridge.local", "password": "wrongpassword"},
        )
        assert bad_pw.status_code == 401

        pat_login = await ac.post(
            "/api/v1/auth/login",
            json={"email": "patient1@healthbridge.local", "password": "PatientPass#2026"},
        )
        assert pat_login.status_code == 200
        assert pat_login.json()["role"] == "patient"

        doc_no_totp = await ac.post(
            "/api/v1/auth/login",
            json={"email": "doctor1@healthbridge.local", "password": "DoctorPass#2026"},
        )
        assert doc_no_totp.status_code == 403

        doc_login = await ac.post(
            "/api/v1/auth/login",
            json={
                "email": "doctor1@healthbridge.local",
                "password": "DoctorPass#2026",
                "totp": totp_code,
            },
        )
        assert doc_login.status_code == 200
        tok = doc_login.json()["access_token"]

        me = await ac.get("/api/v1/me", headers={"Authorization": f"Bearer {tok}"})
        assert me.status_code == 200
        assert me.json()["role"] == "doctor"
        assert me.json()["mfa_verified"] is True
