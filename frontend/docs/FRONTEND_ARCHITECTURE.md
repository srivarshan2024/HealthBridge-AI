# Frontend architecture

## Scope and stack

HealthBridge-AI is a frontend-only healthcare and wellness concept. The code
currently provides a public landing page and four role-oriented demo
workspaces. It has no production backend connection.

The versions declared in [`package.json`](../package.json) are:

- Next.js 16.5.1 with the App Router
- React and React DOM 19.3.1
- TypeScript 5 with strict type checking enabled
- Tailwind CSS 4.3.3
- CSS Modules for dashboard-specific styling
- Geist Sans through `next/font`

The project has no icon, component-library, data-fetching, or form-library
dependency. Icons are inline SVG React components.

## Application structure

```text
frontend/
├── app/
│   ├── layout.tsx
│   ├── page.tsx
│   ├── globals.css
│   ├── patient/
│   │   ├── layout.tsx
│   │   └── [section]/page.tsx
│   ├── doctor/
│   │   ├── layout.tsx
│   │   ├── patients/[patientId]/page.tsx
│   │   └── [section]/page.tsx
│   ├── pharmacy/
│   └── admin/
├── components/
│   ├── dashboard/
│   │   ├── dashboard-sidebar.tsx
│   │   └── workspace-placeholder.tsx
│   ├── patient/
│   │   ├── patient-demo-context.tsx
│   │   ├── patient-demo-data.ts
│   │   ├── patient-section-layout.tsx
│   │   ├── patient-access-pages.tsx
│   │   ├── patient-*-page.tsx
│   │   └── patient-features.module.css
│   ├── patient/dashboard/
│   │   ├── dashboard-icon.tsx
│   │   ├── patient-dashboard.tsx
│   │   └── patient-dashboard.module.css
│   ├── doctor/dashboard/
│   ├── doctor/
│   │   ├── doctor-patients-page.tsx
│   │   ├── doctor-records-page.tsx
│   │   ├── doctor-prescriptions-page.tsx
│   │   ├── doctor-demo-data.ts
│   │   ├── doctor-access-utils.ts
│   │   ├── doctor-navigation.ts
│   │   ├── doctor-section-layout.tsx
│   │   └── doctor-features.module.css
│   ├── pharmacy/dashboard/
│   └── admin/dashboard/
└── docs/
```

Each portal directory under `components/` contains its dashboard component and
its CSS Module; the Doctor and Patient feature workflows also have dedicated
components and styles. The shared `DashboardSidebar` receives typed navigation
groups, an active path, and mobile-menu state from the portal component.
`DashboardIcon` provides the SVG icons used by dashboards. The landing page
has its own small icon component. `WorkspacePlaceholder` supplies the common
layout for incomplete portal sections. Patient feature screens share a
patient-only section shell, navigation groups, demo data context, and CSS
Module; each dynamic route still owns its section metadata.

## Routing and layout

[`app/layout.tsx`](../app/layout.tsx) is the root layout. It sets the document
language, global font class, metadata, and body layout. The Patient, Doctor,
and Pharmacy portals use nested layouts that share the same local demo-state
store; Admin uses only the root layout.

| Route | Implementation |
| --- | --- |
| `/` | Landing page in [`app/page.tsx`](../app/page.tsx) |
| `/patient/dashboard` | Patient dashboard |
| `/doctor/dashboard` | Doctor dashboard |
| `/pharmacy/dashboard` | Pharmacy dashboard |
| `/admin/dashboard` | Admin dashboard |
| `/patient/[section]` | Records, appointments, prescriptions, wellness, access requests, consent management, and access history are demo screens; profile and settings are placeholders |
| `/doctor/patients` | Patient/access-request demo workspace |
| `/doctor/patients/[patientId]` | Statically generated fictional patient profile/access routes |
| `/doctor/records` | Consent-gated fictional history/report viewer and local clinical notes |
| `/doctor/prescriptions` | Consent-gated local prescription, simulated signing, QR-art, lifecycle, and extension workflows |
| `/doctor/[section]` | Doctor appointments, profile, and settings remain placeholders |
| `/pharmacy/prescriptions` | Doctor-shared prescription details/status and extension-request demo queue |
| `/pharmacy/verification` | Simulated scanner interface, manual demo-code lookup, and status result |
| `/pharmacy/dispensing` | Consent/status-gated partial/full demo dispensing and local ledger |
| `/pharmacy/[section]` | Pharmacy profile and settings remain placeholders |
| `/admin/[section]` | Admin section placeholders |

Dashboard pages import their corresponding client component. The dynamic
section pages define the supported section names, use `generateStaticParams()`,
provide metadata, and call `notFound()` for unknown sections.

## Styling and responsive behavior

[`app/globals.css`](../app/globals.css) imports Tailwind CSS, defines the
HealthBridge-AI color tokens, styles the landing page, and includes global
focus-visible and reduced-motion rules. Tailwind utility classes are used in
the root layout; most page presentation is implemented in global CSS or CSS
Modules.

The patient dashboard CSS Module supplies the shared dashboard shell and
common panel styles. Doctor, Pharmacy, and Admin CSS Modules add portal-specific
layout and component styles. Breakpoints are defined per stylesheet rather
than by a single shared breakpoint system. Dashboard mobile navigation uses
the shared sidebar with a portal-provided toggle and overlay. The design uses
semantic regions, labels, focus states, and reduced-motion preferences, but
still needs manual accessibility review; see
[`TESTING_AND_SETUP.md`](./TESTING_AND_SETUP.md).

## Frontend data flow

The dashboard components and portal feature pages are client components where
interactive state is needed. Patient sample records and prescription details
live in `patient-demo-data.ts`. Patient requests, consent grants, appointments,
and wellness check-ins share a versioned, runtime-validated browser
`localStorage` snapshot in `patient-demo-context.tsx`. The Doctor layout uses
the same store for fictional access requests, clinical notes, prescriptions,
status histories, and treatment-extension requests. The Pharmacy layout also
uses that store to read Doctor-issued prescriptions and Patient-approved
prescription-sharing scope, and to persist fictional dispensing transactions.
The store upgrades the previous Patient-only v1 and shared v2 snapshots to
v3 and surfaces storage errors; it is not secure storage or authorization.
Doctor and Pharmacy record screens withhold protected demo details unless
active, unexpired prescription-sharing demo consent exists. Pharmacy also
checks the Doctor lifecycle state and a fictional valid-through date before
allowing a local dispense. These are client-side UI and state guards only.

The wellness chat remains in page memory. Doctor dashboard filters, legacy
Pharmacy dashboard sample controls, and Admin interactions use component state
and reset when their pages are reloaded. The new Pharmacy feature transactions
persist in the shared fictional local store. There is no API client,
`fetch`/Axios call, or application API route in the current frontend. Browser
storage must not be used for real health data.

The Doctor and Admin dashboards derive a display date on the client while
providing a stable server snapshot to avoid a date-text hydration difference.
Patient feature scheduling uses a fixed demonstration date of December 9,
2026; Pharmacy dashboard date labels are fixed sample copy. See
[`MOCK_DATA_AND_INTERACTIONS.md`](./MOCK_DATA_AND_INTERACTIONS.md) for what
state changes and what resets.
