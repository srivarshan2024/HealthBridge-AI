import json
from pathlib import Path

from app.core.config import Settings
from app.main import create_app


def test_exported_openapi_schema_matches_app_and_has_required_paths() -> None:
    app = create_app(Settings(ENVIRONMENT="test"))
    live_schema = app.openapi()

    docs_path = Path(__file__).resolve().parent.parent / "docs" / "openapi.json"
    exported_schema = json.loads(docs_path.read_text(encoding="utf-8"))
    assert exported_schema == live_schema

    paths = set(live_schema["paths"].keys())
    required = {
        "/healthz",
        "/readyz",
        "/metrics",
        "/api/v1/auth/signup",
        "/api/v1/me",
        "/api/v1/patients/me",
        "/api/v1/patients/lookup",
        "/api/v1/patients/me/access-history",
        "/api/v1/doctors/me",
        "/api/v1/doctors/{doctor_id}/verify",
        "/api/v1/doctors/{doctor_id}/public-key",
        "/api/v1/consents/requests",
        "/api/v1/consents/{consent_id}/decide",
        "/api/v1/consents/{consent_id}/revoke",
        "/api/v1/consents/emergency-override",
        "/api/v1/records",
        "/api/v1/prescriptions",
        "/api/v1/prescriptions/{prescription_id}/sign",
        "/api/v1/pharmacy/verify",
        "/api/v1/pharmacy/dispense",
        "/api/v1/pharmacy/ledger",
        "/api/v1/appointments",
        "/api/v1/checkins",
        "/api/v1/wellness-ai/chat",
        "/api/v1/audit/verify",
        "/api/v1/admin/verification-queue",
        "/api/v1/admin/breach-report",
    }
    missing = required - paths
    assert not missing, f"Missing required OpenAPI paths: {missing}"
