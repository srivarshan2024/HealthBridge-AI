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
- `/pharmacy/dashboard` — Pharmacy demo
- `/admin/dashboard` — Admin demo

Incomplete portal sections link to labeled placeholder pages.

## Documentation

- [Frontend architecture](./docs/FRONTEND_ARCHITECTURE.md)
- [Portals and features](./docs/PORTALS_AND_FEATURES.md)
- [Mock data and interactions](./docs/MOCK_DATA_AND_INTERACTIONS.md)
- [API integration readiness](./docs/API_INTEGRATION_READINESS.md)
- [Testing and setup](./docs/TESTING_AND_SETUP.md)

## Demo limitations

All dashboard records and identities are fictional. Interactions update local
React state only and reset on reload. There is no production backend,
authentication, database persistence, ABHA/FHIR integration, or real
healthcare operation.
