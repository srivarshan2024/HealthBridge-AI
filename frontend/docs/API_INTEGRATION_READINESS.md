# API integration readiness

## Current state

There is no API client, backend service, route handler, server action, or
`fetch`/Axios call in the current frontend. Dashboard data is declared in
component source and state changes remain in the browser. The following
interfaces and paths are planning examples only—not existing APIs, contracts,
or guarantees about backend behavior.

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
| Patient | Read a dashboard summary, records, appointments, and prescription summaries; submit a wellness check-in only if that feature and its privacy policy are approved. |
| Doctor | Read an authorized schedule and only patient details/records covered by valid access and consent. |
| Pharmacy | Read only prescriptions explicitly shared for the pharmacy workflow; request verification and record dispensing only through a defined, authorized server operation. |
| Admin | Read permitted account and verification queues; submit review decisions only after an actual review process and role permissions are specified. |

### Example endpoint sketches — proposal, not implemented

The following paths are illustrative names to support API design discussion.
They must be reviewed and agreed with the backend team before use:

- `GET /api/v1/patient/dashboard`
- `GET /api/v1/patient/records`
- `GET /api/v1/doctor/appointments`
- `GET /api/v1/doctor/patients`
- `GET /api/v1/pharmacy/prescriptions`
- `POST /api/v1/pharmacy/prescriptions/{id}/verification`
- `POST /api/v1/pharmacy/prescriptions/{id}/dispensing`
- `GET /api/v1/admin/users`
- `GET /api/v1/admin/verification-requests`
- `POST /api/v1/admin/verification-requests/{id}/review`

No request/response schema, endpoint, credential, or server behavior is
currently defined. Resource ownership, identifiers, pagination, status
transitions, idempotency, validation, and error formats are all TBD.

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
