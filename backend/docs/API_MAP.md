# HealthBridge-AI API Map (Frontend Screens → Backend Endpoints)

Base URL: `/api/v1` (plus `/healthz`, `/readyz`, `/metrics`).
All responses include `X-Demo-Mode: true` in demo mode and `X-Request-ID`.

## Frontend Screen → Backend Endpoint Mapping

| Frontend Route | Purpose | Backend Endpoints |
|---|---|---|
| Auth / Onboarding | Login, ABHA signup, session | `POST /api/v1/auth/signup`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/me` |
| `/patient/dashboard` | Profile, records, Rx, appointments, check-ins, AI chat, consents, access history | `GET /api/v1/patients/me`, `PATCH /api/v1/patients/me`, `GET /api/v1/records`, `GET /api/v1/prescriptions`, `GET /api/v1/appointments`, `POST /api/v1/appointments`, `GET /api/v1/appointments/slots`, `POST /api/v1/checkins`, `GET /api/v1/checkins/summary`, `POST /api/v1/wellness-ai/chat`, `GET /api/v1/consents`, `POST /api/v1/consents/{id}/decide`, `POST /api/v1/consents/{id}/revoke`, `GET /api/v1/patients/me/access-history`, `GET /api/v1/notifications` |
| `/doctor/dashboard` | Doctor profile, appointments, pending consents | `GET /api/v1/doctors/me`, `GET /api/v1/appointments`, `GET /api/v1/consents` |
| `/doctor/patients` | ABHA lookup & consent request | `GET /api/v1/patients/lookup?abha=...`, `POST /api/v1/consents/requests`, `POST /api/v1/consents/emergency-override` |
| `/doctor/records` | Consent-gated FHIR records, clinical notes, OCR review | `GET /api/v1/records?patient_id=...`, `POST /api/v1/records`, `POST /api/v1/records/upload-url`, `POST /api/v1/records/ocr-ingest`, `POST /api/v1/records/{id}/approve` |
| `/doctor/prescriptions` | Create, sign, revoke, extend prescriptions | `POST /api/v1/prescriptions`, `GET /api/v1/prescriptions`, `POST /api/v1/prescriptions/{id}/sign`, `POST /api/v1/prescriptions/{id}/revoke`, `POST /api/v1/prescriptions/{id}/extend`, `GET /api/v1/doctors/{id}/public-key` |
| `/pharmacy/dashboard` | Overview & local ledger | `GET /api/v1/me`, `GET /api/v1/pharmacy/ledger` |
| `/pharmacy/prescriptions` | Lookup by QR verification | `POST /api/v1/pharmacy/verify` |
| `/pharmacy/verification` | 4-step QR & Ed25519 signature check | `POST /api/v1/pharmacy/verify` |
| `/pharmacy/dispensing` | Transactional dispense + idempotency | `POST /api/v1/pharmacy/dispense` (requires `Idempotency-Key` header), `GET /api/v1/pharmacy/ledger` |
| `/admin/dashboard` | Verification queue, overrides, audit, metrics, DPDP breach report | `GET /api/v1/admin/verification-queue`, `POST /api/v1/doctors/{id}/verify`, `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/{id}/status`, `GET /api/v1/admin/emergency-overrides`, `POST /api/v1/admin/emergency-overrides/{id}/review`, `GET /api/v1/audit/verify`, `GET /api/v1/admin/metrics`, `POST /api/v1/admin/breach-report` |

## Frontend Mock Data & `localStorage` Locations to Replace

1. `frontend/components/patient/patient-demo-context.tsx`: Stores fictional patient consents, appointments, check-ins, and scripted wellness chat in React state + `localStorage`. Replace with `GET/POST` calls to `/api/v1/consents`, `/api/v1/appointments`, `/api/v1/checkins`, `/api/v1/wellness-ai/chat`, and `/api/v1/patients/me/access-history`.
2. `frontend/components/pharmacy/pharmacy-verification-page.tsx`: Simulates QR scan and verification against local demo state. Replace with `POST /api/v1/pharmacy/verify`.
3. `frontend/components/pharmacy/pharmacy-dispensing-page.tsx`: Mutates browser-local dispense ledger in `localStorage`. Replace with `POST /api/v1/pharmacy/dispense` (passing a unique `Idempotency-Key` per dispense attempt) and `GET /api/v1/pharmacy/ledger`.
4. Static demo arrays across `frontend/components/doctor/*` and `frontend/components/admin/*`: Replace with `/api/v1/doctors/*`, `/api/v1/patients/lookup`, `/api/v1/records`, `/api/v1/prescriptions`, and `/api/v1/admin/*`.
