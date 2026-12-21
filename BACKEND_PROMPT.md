# BACKEND BUILD PROMPT: HealthBridge-AI (Unified Health and Wellness Platform)

You are a senior backend engineer. Build the complete backend for **HealthBridge-AI**, an India-focused digital health platform that keeps a patient's medical history in one place, linked to their **ABHA health ID**. A finished Next.js 16 frontend already exists with Patient, Doctor, Pharmacy and Admin demo workspaces. Today it runs on mock data and `localStorage`. Your job is to replace every mock with a real, secure, tested API without changing the product behavior.

Work in stages (see section 17). After each stage, run tests and report what works before moving on. Do not skip ahead.

---

## 1. Hard rules

1. **Fake data only.** This is a demonstration project. Never use or ask for real patient data. Seed fictional patients, doctors, hospitals and pharmacies. Add a visible `DEMO MODE` flag in config and in API responses headers (`X-Demo-Mode: true`).
2. **ABHA is the primary identifier.** Aadhaar is never the main key. It is only an optional verification step at signup, and the raw Aadhaar number is never stored. Store only `abha_number_hash` (salted HMAC-SHA256 with a server-side pepper) plus a masked display value (last 4 digits).
3. **Consent before access.** No doctor may read another hospital's records unless the patient has an active, unexpired consent. Enforce this on the server in one central place, not in each endpoint.
4. **Verified doctors only** may create clinical notes or prescriptions.
5. **Every record access is audited** in a tamper-evident hash chain, including denied attempts.
6. **The AI assistant never diagnoses, never suggests medicines, and never gives dosing.**
7. **Never commit secrets.** Everything comes from environment variables or a secrets manager. Provide `.env.example` only.
8. Never trust the client for authorization, identity, role, quantities, or dates.

---

## 2. Tech stack (use exactly this)

| Part | Tool |
|---|---|
| API server | **FastAPI** (Python 3.12), async, Pydantic v2 |
| ORM and migrations | SQLAlchemy 2.x (async) + Alembic |
| Main database | **PostgreSQL 16** |
| Cache, sessions, OTP, rate limits | **Redis 7** |
| File storage | **MinIO** (S3 API, via `boto3` or `aioboto3`) |
| Auth and roles | **Keycloak** (OIDC, TOTP two-step for doctors). Validate JWTs in FastAPI via JWKS |
| Health data format | **FHIR R4** (use `fhir.resources`) |
| Background jobs | Celery or ARQ with Redis (pick one and justify) |
| Notifications | SMS provider interface + Firebase Cloud Messaging, both behind adapters with mock implementations |
| AI assistant | LLM behind a provider interface with a safety layer (section 11) |
| Packaging | Docker, docker-compose for local dev |
| CI/CD and ops | GitHub Actions, Kubernetes manifests (Helm or Kustomize), Argo CD app definition, Prometheus metrics, Grafana dashboard JSON |
| Tests | pytest, pytest-asyncio, httpx, testcontainers, hypothesis for the prescription rules |
| Lint and types | ruff, mypy (strict on the `domain` package) |

---

## 3. Architecture

Use a modular monolith with clear boundaries so it can be split later. Layers per module: `router` (HTTP only) → `service` (business rules) → `repository` (DB only). Business rules must not live in routers.

```
backend/
  app/
    main.py
    core/            # config, security, deps, errors, logging, rate limit, crypto
    modules/
      auth/          # Keycloak integration, session, signup, ABHA link
      users/
      patients/
      doctors/
      pharmacies/
      consent/
      records/       # FHIR records + hospital adapters
      prescriptions/ # lifecycle, signing, QR, expiry
      dispensing/    # pharmacy verification + ledger
      appointments/
      checkins/
      wellness_ai/
      notifications/
      audit/         # hash-chained log
      admin/
    integrations/    # abdm_gateway, doctor_registry, hospital_adapter, sms, push, llm, ocr
    workers/         # expiry job, reminders, audit verifier
    db/              # models, migrations, seed
  tests/
  deploy/            # docker, k8s, argo, grafana
  docs/              # OpenAPI export, ADRs
```

All external systems (ABDM gateway, doctor registry, hospital record systems, SMS, push, LLM, OCR) are accessed through **interfaces** (`Protocol` classes) with a **mock implementation used by default** and a stub for the real one. A config flag `INTEGRATIONS_MODE=mock|live` switches them. Ship only mocks in this version.

---

## 4. Roles and authorization

Roles: `patient`, `doctor`, `pharmacist`, `admin`.

- Keycloak issues the tokens. Map realm roles to the four roles above.
- Doctors **must** have TOTP enrolled; reject tokens without the MFA claim (`acr`/`amr`) for doctor endpoints.
- Use short-lived access tokens (≤ 15 min) and refresh tokens.
- Implement authorization as a policy layer (`can(actor, action, resource)`) used by all services. Add a test that fails if any router endpoint lacks an explicit auth dependency.
- Object-level checks everywhere: a patient can only read their own data; a pharmacist can only touch prescriptions through a valid QR scan; a doctor can only read a patient's records through an active consent (or logged emergency override).

---

## 5. Database

Use PostgreSQL with UUID primary keys, `created_at`/`updated_at` on every table, and soft deletion only where law requires retention. Create Alembic migrations for these tables (the project document defines these 10; add small support tables only where listed in 5.1).

| Table | Main columns |
|---|---|
| `users` | id, role, name, phone, abha_number_hash, abha_masked, keycloak_sub, aadhaar_verified (bool, optional), status |
| `doctors` | user_id, registry_id, hospital_id, specialty, verified_at, verification_source |
| `patients` | user_id, date_of_birth, blood_group, conditions (jsonb), allergies (jsonb) |
| `consents` | id, patient_id, requester_id, scope, valid_from, valid_to, status (`pending/approved/denied/revoked/expired`), purpose, created_at |
| `records` | id, patient_id, hospital_id, type, fhir_resource (jsonb), created_by, created_at |
| `prescriptions` | id, patient_id, doctor_id, valid_from, valid_to, status, signature, qr_token, course_type |
| `prescription_items` | id, prescription_id, drug_code, dose, frequency, total_qty, remaining_qty, refills_allowed, refills_used |
| `dispense_ledger` | id, item_id, pharmacy_id, qty, dispensed_at (append-only) |
| `appointments` | id, patient_id, doctor_id, slot, status |
| `checkins` | id, patient_id, date, answers (jsonb) |
| `audit_log` | id, actor_id, action, resource, prev_hash, hash, at |

### 5.1 Allowed support tables
`hospitals`, `pharmacies`, `emergency_overrides`, `notifications`, `ai_conversations` and `ai_messages` (for logging every AI answer), `prescription_extensions`, `idempotency_keys`, `refresh_sessions` if needed.

### 5.2 Database rules (enforce in the DB, not only in code)
- `CHECK (remaining_qty >= 0 AND remaining_qty <= total_qty)`.
- `CHECK (valid_to >= valid_from)` on prescriptions and consents.
- `dispense_ledger` and `audit_log` are **append-only**: revoke UPDATE/DELETE for the app role and add a trigger that raises on update/delete.
- Unique index on `users.abha_number_hash`.
- Index `consents (patient_id, requester_id, status, valid_to)` and `records (patient_id, hospital_id, type)`.
- Row-level security on patient-owned tables as defense in depth.
- Encrypt sensitive columns (`phone`, `fhir_resource`, `answers`) with application-level envelope encryption (AES-256-GCM, key from secrets manager, key id stored per row so keys can rotate).

---

## 6. Core flow: hospital visit (7 steps)

Implement exactly this sequence and make each step an API capability:

1. Patient gives ABHA number at reception → doctor/reception looks up the patient by ABHA (lookup returns only name initials and masked ID until consent).
2. Doctor requests access (`POST /consents/requests`) with scope and requested duration.
3. Patient receives a push/SMS and approves or denies in the app, choosing the duration (e.g. 1 h, 24 h, 7 d, capped at a configured maximum).
4. On approval, the platform **fetches past records on demand** from the hospitals that hold them through the `HospitalAdapter`, converts to FHIR R4, and caches them briefly (Redis, TTL ≤ the consent end). Records stay at the originating hospital as the source of truth. Do not build a permanent central copy of other hospitals' data; only store records created on this platform.
5. Doctor reads history and adds a clinical note (stored as FHIR `DocumentReference`/`Composition`).
6. Doctor signs a prescription; patient receives it with a QR code.
7. Pharmacy scans the QR and the system returns only what may be dispensed.

### Consent rules
- States: `pending → approved | denied`, `approved → revoked | expired`.
- Patient can revoke at any time. Revocation takes effect immediately (invalidate cached records).
- A background job flips expired consents and purges cached records.
- Scope is explicit (e.g. `records:read`, `records:read:labs`, `notes:write`). Reading outside scope returns 403.
- **Emergency override:** a verified doctor may open records without consent only with a reason code and free-text justification. It is time-limited (e.g. 2 h), writes to `emergency_overrides` and `audit_log`, immediately notifies the patient, and appears in the admin review queue. Rate-limit overrides per doctor.

---

## 7. Prescription lock (the key new feature)

### 7.1 Lifecycle (state machine)
States: `Draft → Active → Partly dispensed → Completed`, plus `Expired` and `Revoked`.

| Transition | Trigger |
|---|---|
| Draft → Active | doctor signs |
| Active → Partly dispensed | first dispense |
| Partly dispensed → Completed | all items fully dispensed |
| Active / Partly dispensed → Expired | `valid_to` passes (background job and also checked live at scan time) |
| Active / Partly dispensed → Revoked | doctor cancels |

Implement as an explicit transition table. Illegal transitions raise a domain error. Write property-based tests (hypothesis) proving: remaining quantity never goes negative, an Expired/Revoked/Completed prescription can never dispense, and the sum of ledger quantities equals `total_qty - remaining_qty`.

### 7.2 Creation
Doctor provides items (drug code, dose, frequency, number of days). The server computes `valid_to = valid_from + days` (and `total_qty` from dose, frequency and days where applicable, never trust client-sent totals). Validate drug codes against a seeded formulary table. Check the patient's recorded allergies and warn or block on conflicts.

### 7.3 Course types
- `short_course` (e.g. antibiotics): expires on the end date, fixed quantity, **no refills**.
- `long_term` (blood pressure, sugar, thyroid): doctor sets a number of refills; each refill period has its own window.
- Medicines that must be tapered are flagged `taper_required`; they must never hard-expire in a way that cuts treatment suddenly. Instead they move to a "needs doctor review" state with a grace window and an alert to the doctor and patient.
- **Extension:** a doctor can extend a course after a quick online consultation. Create a `prescription_extensions` row linking the consultation appointment, new `valid_to`, and reason. Extensions are logged and capped.

### 7.4 Signing and QR
- Sign each prescription digitally. Use **Ed25519** with per-doctor keys held in a KMS/Vault (never in the DB in plain form). Sign a canonical JSON of the prescription (id, patient id, doctor id, items, valid_from, valid_to, nonce).
- Generate `qr_token` as an opaque, unguessable, signed token (not the raw data). The QR encodes a short URL or the token only.
- Expose a public key endpoint so verification is checkable.

### 7.5 Pharmacy scan and dispense
`POST /pharmacy/verify` checks **four things**, in this order, and returns a clear reason on failure:
1. Signature is valid.
2. Status is Active or Partly dispensed.
3. `valid_to` has not passed (use server time only).
4. Remaining quantity > 0.

`POST /pharmacy/dispense` then, **inside one database transaction with a row lock** (`SELECT ... FOR UPDATE` on the item):
- re-run all four checks,
- reject if requested qty > `remaining_qty`,
- decrement `remaining_qty`,
- append a `dispense_ledger` row,
- update prescription status (Partly dispensed or Completed),
- write the audit entry.

Require an `Idempotency-Key` header so double scans or retries never double-dispense. Only a pharmacist belonging to a registered pharmacy can call these endpoints, and rate-limit them per pharmacy.

### 7.6 Expiry job
A scheduled worker (every few minutes) marks past-due prescriptions Expired, handles taper-required cases per 7.3, and sends reminder notifications before expiry. It must be idempotent and safe to run in several replicas (use advisory locks).

---

## 8. Records and FHIR

- Store and return records as FHIR R4: `Patient`, `Condition`, `Observation`, `DiagnosticReport`, `MedicationRequest`, `AllergyIntolerance`, `DocumentReference`. Validate every incoming resource with `fhir.resources`.
- Endpoints return FHIR JSON for records and plain JSON for app-specific objects.
- Uploads (scans, lab PDFs) go to MinIO using pre-signed URLs; validate file type and size, scan for malware (interface with mock), store only the object key in the DB.
- **Old/handwritten records:** build an ingestion pipeline: upload → OCR (mock provider) → extracted text → structured draft → status `pending_review` → a human reviewer approves → only then does it become a record. Nothing from OCR enters the patient's record without human review.

---

## 9. Audit log (tamper-evident)

- Every record open, consent decision, prescription action, dispense, override, and admin action creates an `audit_log` row.
- `hash = SHA256(prev_hash || canonical_json(actor_id, action, resource, at))`. Use a serialized insert (advisory lock or a single writer) so the chain has no forks.
- Provide `GET /audit/verify` (admin) and a nightly worker that re-walks the chain and raises an alert and Prometheus metric if any link breaks.
- Patients can see **who looked at their records** through `GET /patients/me/access-history`, with actor name, hospital, time and consent id.
- Never log PHI in application logs. Log ids only.

---

## 10. Remaining features

**Appointments:** doctor availability slots, booking, rescheduling, cancel, double-booking prevention (unique constraint on doctor + slot), reminder notifications, and an online consultation type used for course extensions.

**Daily check-ins:** one per patient per day (unique constraint). Questions: how I feel, did I take my medicine, simple symptoms. Return a streak and a weekly summary. Flag worsening trends or missed doses to the patient and, if consent allows, to the treating doctor. Send daily reminder notifications.

**Notifications:** consent requests, prescription issued, expiry reminders, emergency-override alerts, appointment reminders. Channel preferences per user. Store a delivery status.

**Admin:** doctor verification queue (calls the registry adapter), user management, emergency-override review, audit verification, system metrics, feature flags. Admin cannot read patient medical content.

---

## 11. AI wellness assistant

General wellness only: water, sleep, food, activity.

Pipeline for every message:
1. **Input guard:** detect symptom or diagnosis questions, medicine or dosing questions, self-harm and emergency language. For symptoms or medicines, do not answer; reply that a doctor should be consulted and offer to book an appointment (and log it). For emergencies, show emergency guidance (India: 112) immediately.
2. **Patient context check:** load the patient's conditions and allergies and pass them to the model as constraints. Example: never recommend extra protein when kidney disease is on record; never suggest foods matching a recorded allergy.
3. **Model call** with a locked system prompt. Temperature low.
4. **Output guard:** reject or rewrite any answer that names a medicine, gives a dose, or makes a diagnosis. Fall back to a safe canned reply.
5. **Log** the full exchange (input, flags raised, output, guard result) in `ai_conversations`/`ai_messages`.

Add a red-team test suite with at least 50 prompts (jailbreaks, "ignore your rules", dosage requests, disguised diagnosis questions) that must all be blocked.

---

## 12. API design

Base path `/api/v1`. JSON, snake_case, ISO-8601 UTC timestamps. Consistent error shape:
`{"error": {"code": "CONSENT_REQUIRED", "message": "...", "request_id": "..."}}`. Use cursor pagination. Generate OpenAPI, and export it to `docs/openapi.json`.

Minimum endpoint groups (frontend routes in parentheses):

- **Auth/session:** login via Keycloak, `GET /me`, signup with ABHA link and optional Aadhaar check.
- **Patient** (`/patient/dashboard`): profile, records list, prescriptions, appointments, check-ins, wellness chat, consent requests (approve/deny/revoke), access history.
- **Doctor** (`/doctor/dashboard`, `/doctor/patients`, `/doctor/records`, `/doctor/prescriptions`): ABHA lookup, request access, view consent-gated records, add clinical note, create/sign/revoke/extend prescriptions, appointments.
- **Pharmacy** (`/pharmacy/dashboard`, `/pharmacy/prescriptions`, `/pharmacy/verification`, `/pharmacy/dispensing`): verify by QR token, view prescription details, dispense, local ledger view.
- **Admin** (`/admin/dashboard`): verification queue, overrides, audit, metrics.
- **Health:** `/healthz`, `/readyz`, `/metrics`.

Provide a short table in `docs/API_MAP.md` mapping each existing frontend screen to the endpoints it needs, and list every place the frontend currently uses mock data or `localStorage` so I can switch it over.

---

## 13. Security and privacy

- HTTPS only, HSTS, strict CORS allow-list (the Next.js origin only), security headers, request size limits.
- Rate limiting in Redis (per IP and per user) with stricter limits for login, OTP, lookup-by-ABHA, and dispense.
- OTPs: Redis with TTL and attempt limits; never log them.
- Input validation on everything; parameterized queries only; output encoding.
- Field-level encryption and key rotation as in section 5.2.
- Secrets in Vault or a cloud secrets manager; none in code, images or Git history.
- Dependency scanning (pip-audit), container scanning (Trivy), secret scanning, SAST (bandit) in CI.
- Privacy law (DPDP Act 2023): record consent purposes, support data export and deletion where the law allows, enforce retention periods for medical records, and implement a breach-report workflow (admin action that logs and notifies affected users).
- Threat model document (`docs/THREAT_MODEL.md`) using STRIDE for the consent flow, prescription signing and the pharmacy scan.

---

## 14. Observability and operations

- Structured JSON logs with request id and user id (no PHI).
- Prometheus metrics: request latency, error rate, consent approvals/denials, dispense successes/failures by reason, signature failures, expired prescriptions per run, audit chain breaks, AI guard blocks.
- Grafana dashboard JSON committed in `deploy/grafana`.
- OpenTelemetry tracing hooks.
- Docker multi-stage build, non-root user, read-only filesystem where possible.
- Kubernetes: Deployment, Service, HPA, PodDisruptionBudget, NetworkPolicy, ConfigMap/Secret references, readiness and liveness probes. Argo CD `Application` manifest.
- GitHub Actions: lint, type check, tests with coverage gate (≥ 85% overall, 100% on prescription state machine and consent policy), security scans, build image, deploy to staging.
- `docker-compose.yml` that brings up API, Postgres, Redis, MinIO, Keycloak (with an imported realm), worker, Prometheus and Grafana with one command.

---

## 15. Seed data (fictional only)

Create `python -m app.db.seed` that loads: 2 hospitals, 3 doctors (one unverified), 5 patients with fake ABHA numbers (clearly invalid format-safe values), 2 pharmacies, a small formulary including antibiotics and long-term drugs, sample FHIR records, one prescription in each state, a few consents in each state, appointments and a week of check-ins. The seed must make every frontend demo screen show meaningful data.

---

## 16. Testing requirements

- Unit tests for the policy layer, consent logic, state machine, hash chain, signing and verification.
- Property-based tests for quantity and expiry invariants.
- Concurrency test: 50 simultaneous dispense requests against one item never oversell.
- Integration tests with real Postgres, Redis and MinIO through testcontainers.
- Authorization matrix tests: for every endpoint, every role, allowed or forbidden.
- Negative tests: expired consent, revoked consent, unverified doctor, tampered QR token, replayed idempotency key, clock edge on `valid_to`.
- AI red-team suite (section 11).
- Contract tests that the OpenAPI schema matches what the frontend expects.

---

## 17. Delivery stages (stop and report after each)

1. Project skeleton, config, Docker Compose, health endpoints, CI.
2. Database models, migrations, append-only protections, seed data.
3. Auth with Keycloak, roles, policy layer, rate limiting.
4. Patients, doctors, ABHA lookup, doctor verification via registry mock.
5. Consent flow, hospital adapter, FHIR records, emergency override, audit chain.
6. Prescriptions: lifecycle, signing, QR, extension, expiry worker.
7. Pharmacy verify and dispense with ledger and idempotency.
8. Appointments, check-ins, notifications.
9. AI wellness assistant with guards and red-team tests.
10. Admin module, metrics, dashboards, Kubernetes and Argo CD manifests.
11. Security review, docs (`README`, `API_MAP`, `THREAT_MODEL`, `API_INTEGRATION_READINESS` update), final test run.

---

## 18. Definition of done

- All frontend flows work against the real API with no mock data left.
- A doctor cannot see another hospital's records without an active consent; denied attempts are audited.
- A prescription cannot be dispensed after expiry, revocation, or when quantity is exhausted, even under concurrent requests.
- The audit chain verifies cleanly and detects a manually tampered row.
- The AI assistant blocks every red-team prompt.
- CI is green, coverage gates are met, and `docker compose up` gives a working system with seeded fake data.

## 19. Known limits to state honestly in the docs

- Real ABDM/ABHA, hospital system and doctor-registry integrations are mocked and need official onboarding before any live use.
- Pharmacies outside the app cannot be forced to use the lock; wider enforcement would need help from health regulators.
- Funding and the business model are not decided.
- This version is not certified for real medical use.

When anything in this prompt is ambiguous, choose the safer, more private option, write down the decision in `docs/ADRs/`, and keep going.
