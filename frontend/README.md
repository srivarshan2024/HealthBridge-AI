# HealthBridge-AI frontend

HealthBridge-AI is a healthcare and wellness concept frontend with a public
landing page and Patient, Doctor, Pharmacy, and Admin demo workspaces.

## Stack

Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, and CSS Modules.

## Setup and commands

Requires Node.js `>=20.9.0` and npm. From `frontend/`:

```bash
npm ci
npm run dev
```

Other available scripts: `npm run lint`, `npm run build`, and
`npm run start` (after building). Open `http://localhost:3000` for the
development server.

## Main routes

- `/` — Landing page
- `/patient/dashboard` — Patient demo
- `/doctor/dashboard` — Doctor demo
- `/doctor/patients`, `/doctor/records`, `/doctor/prescriptions` — Doctor
  access, history/notes, and prescription demo workflows
- `/pharmacy/dashboard` — Pharmacy demo
- `/pharmacy/prescriptions`, `/pharmacy/verification`, `/pharmacy/dispensing`
  — shared prescription details, simulated verification, and local demo ledger
- `/admin/dashboard` — Admin demo

Patient records, appointments, prescriptions, wellness, access requests,
consent management, and access history have demo screens. Doctor patient
access requests, consent-gated sample records/notes, and prescription
lifecycle workflows are also implemented as local demos. Patient profile and
settings remain placeholders; Doctor appointments/profile/settings and
Pharmacy profile/settings and incomplete Admin sections also remain
placeholders.

## Documentation

- [Frontend architecture](./docs/FRONTEND_ARCHITECTURE.md)
- [Portals and features](./docs/PORTALS_AND_FEATURES.md)
- [Feature requirements audit](./docs/FEATURE_REQUIREMENTS_AUDIT.md)
- [Mock data and interactions](./docs/MOCK_DATA_AND_INTERACTIONS.md)
- [API integration readiness](./docs/API_INTEGRATION_READINESS.md)
- [Testing and setup](./docs/TESTING_AND_SETUP.md)

## Current feature coverage

The source-verified audit covers the original 30 Patient, Doctor, and Pharmacy
requirements plus a separately counted Admin and platform inventory (44
items total). Of the original 30, 28 are functioning mock/demo workflows and
two QR requirements have display-only artwork; none is production-integrated.
The expanded audit also identifies Admin placeholders and the absence of
authentication. See the detailed audit for item-level evidence and
limitations.

## Demo limitations

All dashboard records and identities are fictional. Selected Patient demo
consent, appointment, and check-in state is stored in this browser's
`localStorage`; it is not secure storage and is not a backend. Patient chat
messages and dashboard-only interactions remain transient. Doctor and
Pharmacy consent/status gates are client-side demonstrations, not real
authorization; signing is simulated, QR-style artwork is non-scannable, and
Pharmacy dispense records are fictional local state. There is no production
backend, authentication, database persistence, ABHA/FHIR integration, real
scanning, or healthcare operation.
