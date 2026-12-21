# HealthBridge-AI Backend

ABHA-linked Unified Health and Wellness Platform backend built with **FastAPI**, **PostgreSQL 16**, **Redis 7**, **MinIO**, **Keycloak**, **FHIR R4** (`fhir.resources`), and **ARQ**.

> **DEMO MODE**: This project uses fictional seeded data only (`X-Demo-Mode: true`). It is **not certified for real medical use**.

## Quick Start (Docker Compose)

```bash
cp .env.example .env
docker compose up --build
```

- **API & Swagger**: http://localhost:8000 (`/docs`, `/healthz`, `/readyz`, `/metrics`)
- **Keycloak**: http://localhost:8080 (realm `healthbridge`, imported from `deploy/keycloak/realm-export.json`)
- **MinIO Console**: http://localhost:9001
- **Prometheus**: http://localhost:9090
- **Grafana**: http://localhost:3001 (dashboard in `deploy/grafana/healthbridge-dashboard.json`)

## Seed Fictional Data

```bash
uv run python -m app.db.seed
```

Seeds 2 hospitals, 3 doctors (1 unverified), 5 patients with fake ABHA numbers (`99-0000-0000-0001`..`0005`), 2 pharmacies, 6 formulary drugs, sample FHIR R4 records, 6 prescriptions (one in each state), 5 consents (one in each state), appointments, 7 days of check-ins, and a genesis `audit_log` entry.

## Local Verification

```bash
uv sync --extra dev
uv run ruff check app tests
uv run mypy app
uv run bandit -r app -ll
uv run pytest --cov=app --cov-report=term-missing --cov-fail-under=85
```

## Documentation

- [OpenAPI Schema](docs/openapi.json)
- [Frontend-to-Backend API Map](docs/API_MAP.md)
- [STRIDE Threat Model](docs/THREAT_MODEL.md)
- [ADR 0001: ARQ Background Worker](docs/ADRs/0001-background-jobs-arq.md)

## Known Limits

- Real ABDM/ABHA, hospital system, and doctor-registry integrations are mocked (`INTEGRATIONS_MODE=mock`) and require official onboarding before any live use.
- Pharmacies outside the app cannot be forced to use the prescription lock; wider enforcement would require integration with health regulators.
- Funding and the business model are not decided.
- This version is not certified for real medical use.
