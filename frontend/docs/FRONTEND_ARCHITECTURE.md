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
│   ├── doctor/
│   ├── pharmacy/
│   └── admin/
├── components/
│   ├── dashboard/
│   │   ├── dashboard-sidebar.tsx
│   │   └── workspace-placeholder.tsx
│   ├── patient/dashboard/
│   │   ├── dashboard-icon.tsx
│   │   ├── patient-dashboard.tsx
│   │   └── patient-dashboard.module.css
│   ├── doctor/dashboard/
│   ├── pharmacy/dashboard/
│   └── admin/dashboard/
└── docs/
```

Each portal directory under `components/` contains its dashboard component and
its CSS Module. The shared `DashboardSidebar` receives typed navigation
groups, an active path, and mobile-menu state from the portal component.
`DashboardIcon` provides the SVG icons used by dashboards. The landing page
has its own small icon component. `WorkspacePlaceholder` supplies the common
layout for incomplete portal sections; each dynamic route still owns its
section content and metadata.

## Routing and layout

[`app/layout.tsx`](../app/layout.tsx) is the root layout. It sets the document
language, global font class, metadata, and body layout. There are no nested
portal layouts.

| Route | Implementation |
| --- | --- |
| `/` | Landing page in [`app/page.tsx`](../app/page.tsx) |
| `/patient/dashboard` | Patient dashboard |
| `/doctor/dashboard` | Doctor dashboard |
| `/pharmacy/dashboard` | Pharmacy dashboard |
| `/admin/dashboard` | Admin dashboard |
| `/patient/[section]` | Patient section placeholders |
| `/doctor/[section]` | Doctor section placeholders |
| `/pharmacy/[section]` | Pharmacy section placeholders |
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

The four dashboard components are client components because they use React
state for local interactions. Sample records, appointments, prescriptions,
users, and workflows are declared in the component source and rendered
directly. `useMemo` derives filtered views from local search and filter state.
There is no API client, `fetch`/Axios call, browser storage, or application API
route in the current frontend.

The Doctor and Admin dashboards derive a display date on the client while
providing a stable server snapshot to avoid a date-text hydration difference.
Patient and Pharmacy dashboard date labels are fixed sample copy. See
[`MOCK_DATA_AND_INTERACTIONS.md`](./MOCK_DATA_AND_INTERACTIONS.md) for what
state changes and what resets.
