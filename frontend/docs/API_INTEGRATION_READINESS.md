# API integration readiness

## Current state

There is no API client, backend service, route handler, server action, or
`fetch`/Axios call in the current frontend. Dashboard data is declared in
component source and state changes remain in the browser. Selected fictional
Patient consent, appointment, and check-in demos are stored in browser
`localStorage`; that storage is not secure, authoritative, or appropriate for
real health information. The following
interfaces and paths are planning examples only—not existing APIs, contracts,
or guarantees about backend behavior.
The Patient wellness chat currently returns scripted client-side demo
responses; it is not connected to an AI model or service.

## Likely integration boundaries

The current portal components provide natural UI boundaries, but their
hard-coded arrays and local update functions are not service abstractions.
Before connecting a backend, introduce an agreed, typed data-access layer
between the route/dashboard UI and the service. Decide with the backend team
whether initial reads should use Server Components, a dedicated client data
layer, or another established project pattern. Keep authorization and
business rules on the trusted server.

| Portal | Proposed resource boundary (TBD) |
| --- | --- |
| Patient | Read a dashboard summary, records, appointments, and prescription summaries; submit a wellness check-in only if that feature and its privacy policy are approved; request/review consent, revoke access, and read access history only through server-authoritative workflows. |
| Doctor | Read an authorized schedule; submit access requests; read patient details/records and create notes only after server-confirmed authorization and consent; create/review prescription workflow data and submit treatment-extension requests only through agreed server operations. |
| Pharmacy | Read prescription details only after server-authoritative sharing consent; submit a reference for server-side verification; read expiry/revocation and dispensing status; record permitted dispensing transactions and read their history; display refill/extension information only from an agreed source. |
| Admin | Read permitted account and verification queues; submit review decisions only after an actual review process and role permissions are specified. |

### Example endpoint sketches — proposal, not implemented

The following paths are illustrative names to support API design discussion.
They must be reviewed and agreed with the backend team before use:

- `GET /api/v1/patient/dashboard`
- `GET /api/v1/patient/records`
- `GET /api/v1/patient/access-requests`
- `POST /api/v1/patient/access-requests/{id}/decision`
- `GET /api/v1/patient/consents`
- `POST /api/v1/patient/consents/{id}/revocation`
- `GET /api/v1/patient/access-history`
- `GET /api/v1/patient/appointments`
- `POST /api/v1/patient/appointments`
- `POST /api/v1/patient/wellness-check-ins`
- `GET /api/v1/doctor/appointments`
- `GET /api/v1/doctor/patients`
- `POST /api/v1/doctor/access-requests`
- `GET /api/v1/doctor/patients/{patientId}/records`
- `GET /api/v1/doctor/patients/{patientId}/clinical-notes`
- `POST /api/v1/doctor/patients/{patientId}/clinical-notes`
- `PUT /api/v1/doctor/clinical-notes/{noteId}`
- `POST /api/v1/doctor/prescriptions`
- `POST /api/v1/doctor/prescriptions/{prescriptionId}/review`
- `POST /api/v1/doctor/prescriptions/{prescriptionId}/sign` (only if an approved signing model is defined)
- `POST /api/v1/doctor/prescriptions/{prescriptionId}/treatment-extensions`
- `GET /api/v1/pharmacy/prescriptions`
- `GET /api/v1/pharmacy/prescriptions/{id}`
- `POST /api/v1/pharmacy/prescriptions/{id}/verification`
- `POST /api/v1/pharmacy/prescriptions/{id}/dispensing`
- `GET /api/v1/pharmacy/dispensing-history`
- `GET /api/v1/pharmacy/prescriptions/{id}/refill-info`
- `GET /api/v1/admin/users`
- `GET /api/v1/admin/verification-requests`
- `POST /api/v1/admin/verification-requests/{id}/review`

No request/response schema, endpoint, credential, or server behavior is
currently defined. Resource ownership, identifiers, pagination, status
transitions, idempotency, validation, and error formats are all TBD. Doctor
clinical-note and prescription routes are proposals only; the current local
demo's simulated signing and QR-style artwork must not be used as credentials
or evidence of a valid clinical action.
The Pharmacy verification/dispense/history/refill paths above are also
proposals. The frontend's scanner-style selector is not a scanner, and its
manual code lookup only searches browser-local demo state. No endpoint,
expiry rule, refill rule, QR format, or dispense authorization is defined.

The consent and appointment paths above are proposals only. The frontend's
local demo consent status does not authorize or revoke actual access, and its
seeded access history is not an authoritative audit log. A production
integration must enforce consent scope, recipient, purpose, duration, and
revocation on the trusted server, and must return server-confirmed status.
Doctor record data and clinical-note mutations must be authorized on every
request, not merely hidden by the current browser-side consent gate.
Pharmacy verification and dispensing must independently validate prescription
issuer/status, expiry, revocation, patient sharing consent, remaining
quantity, and duplicate/replayed requests on the trusted server. The
frontend's persisted demo ledger must never be treated as an audit source.

## Proposed integration considerations

### Loading, errors, and updates

Current pages have no network loading or request-error state. A backend
integration should add explicit loading, empty, retry/error, and mutation
pending/success/failure states where requests can fail. Do not turn failed
requests into empty lists or success-shaped defaults. Validate API responses
at the boundary; TypeScript types alone do not validate runtime JSON. For
workflow updates, display server-confirmed status and handle conflicts or
duplicate requests according to an agreed contract.

### Authentication and authorization

Authentication is not implemented. Choose an approved identity/session
approach with the team. Protect server routes and backend resources using
server-verified identity and role permissions; hiding links in the browser is
not authorization. Avoid storing sensitive access tokens in browser storage.
Define session expiry, sign-out, unauthorized responses, and access-denied
states before exposing real portal data.

### Healthcare privacy, consent, and security

- Collect and return only the minimum data needed for the screen and task.
- Enforce patient consent, scope, recipient, purpose, and expiry on the
  trusted server before sharing records.
- Define a Pharmacy-specific consent and prescription-sharing model; the
  current Pharmacy UI reads the Patient demo's explicit prescription-sharing
  scope but does not implement a production authorization contract.
- Return server-confirmed prescription status and remaining quantity for
  each dispensing transaction; define idempotency and conflict behavior
  before a real ledger or refill workflow is exposed.
- Define auditable access and mutation events without putting health details
  or credentials in logs, analytics, URLs, or client error messages.
- Establish retention, deletion, access revocation, and incident-handling
  policies with the responsible team.
- Review caching and revalidation for sensitive responses; do not allow
  private patient data into shared/public caches.
- Use approved transport/storage security and operational controls. This
  repository does not establish a certification or compliance posture.
- ABHA, FHIR, provider systems, and pharmacy systems are not integrated.
  Any future standards-based integration requires explicit technical,
  privacy, consent, and organizational review.

These are proposed engineering considerations, not claims about existing
backend capabilities or compliance.

---

## Implemented Backend API (Ready for Frontend Integration)

A FastAPI backend is now implemented under `backend/` with the following contract and security controls:

- **OpenAPI Specification**: `backend/docs/openapi.json`
- **Screen-to-Endpoint Map & Mock Replacement List**: `backend/docs/API_MAP.md`
- **STRIDE Threat Model**: `backend/docs/THREAT_MODEL.md`
- **Authentication**: Keycloak OIDC JWT (`Authorization: Bearer <token>`), with TOTP MFA required for `doctor` tokens.
- **Standard Error Envelope**: `{"error": {"code": "...", "message": "...", "request_id": "..."}}`
- **Demo Mode Header**: `X-Demo-Mode: true` on all responses; external ABDM, hospital adapters, doctor registry, SMS/Push, OCR, and LLM providers run in `INTEGRATIONS_MODE=mock` by default.

