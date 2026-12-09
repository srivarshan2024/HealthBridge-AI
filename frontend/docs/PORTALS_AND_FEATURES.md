# Portals and features

This document distinguishes rendered UI from real service behavior. The
dashboards contain fictional examples; a visible control or workflow does not
mean that a healthcare or administrative operation is connected.

## Landing page

**Implemented:** The public page at `/` includes the HealthBridge-AI
introduction, capability overview, three-step explanation, patient/doctor/
pharmacy portal cards, privacy-oriented copy, and footer navigation.

**Implemented navigation:** The portal cards link to their corresponding demo
dashboards. Other landing links navigate to page sections or the example
contact address.

**Not implemented:** The “Sign in” link navigates to the portal section; it
does not authenticate a user. Landing-page descriptions of consent-based
sharing, verified doctor access, digital prescriptions, pharmacy
verification, appointment booking, and a wellness assistant are concept
content, not connected services.

## Patient portal

| Area | Status and behavior |
| --- | --- |
| `/patient/dashboard` | **Implemented UI** with a welcome panel, overview metrics, sample appointment, prescriptions, recent health records, and recent activity. All displayed health-related content is fictional. |
| Record search | **Mocked:** filters the in-memory sample records by type, date, provider, or category and displays a clearable empty state. |
| Wellness check-in | **Mocked:** mood, energy, and sleep selections update React state. Submitting displays a confirmation; the response is not sent or persisted. |
| Notifications | **Mocked:** opens a sample notice with a link to the appointment placeholder. |
| Sidebar links | **Placeholder:** records, appointments, prescriptions, wellness, profile, and settings lead to `/patient/[section]` pages. |

The patient workspace is explicitly marked as a demo and says it is not
connected to a provider or health record system.

## Doctor portal

| Area | Status and behavior |
| --- | --- |
| `/doctor/dashboard` | **Implemented UI** with sample summary metrics, today's schedule, patient list, recent activity, and sample workflow tasks. |
| Appointment status filters | **Mocked:** React state filters the sample schedule by all, upcoming, or completed status. |
| Patient search | **Mocked:** searches fictional names, demo IDs, and appointment/visit text. |
| View actions | **Placeholder:** appointment and patient links navigate to doctor section placeholders. Query parameters identify the selected sample item only; they do not load a real record. |
| Notifications | **Mocked:** opens a sample schedule notice. |
| Sidebar links | **Placeholder:** appointments, patients, records, prescriptions, profile, and settings route to `/doctor/[section]`. |

The dashboard labels patient IDs, appointments, workflow items, and the
workspace as fictional/demo data. It does not provide diagnosis or treatment
recommendations.

## Pharmacy portal

| Area | Status and behavior |
| --- | --- |
| `/pharmacy/dashboard` | **Implemented UI** with sample prescription and dispensing lists, summary metrics, and a recent activity timeline. |
| Search and status filters | **Mocked:** filter the in-memory sample prescription queue; a clearable empty state is provided. |
| QR verification demonstration | **Mocked:** selecting a sample prescription and a verified/unverified outcome displays a simulated result. No camera is accessed and no QR code or real prescription is scanned. A verified demo outcome can change that sample row's local status. |
| Dispensing controls | **Mocked:** “Advance demo” changes the sample dispensed quantity by four units (up to its sample prescribed amount), updates the sample remainder/status, and adds a local activity item. |
| Notifications | **Mocked:** opens a sample pharmacy notice. |
| Sidebar links | **Placeholder:** prescription queue, verification, dispensing, pharmacy profile, and settings route to `/pharmacy/[section]`. |

No prescription is checked, verified, or dispensed in a real pharmacy workflow.

## Admin portal

| Area | Status and behavior |
| --- | --- |
| `/admin/dashboard` | **Implemented UI** with fictional aggregate metrics, a user table, verification request list, and activity timeline. The aggregate figures are sample display values, not live counts. |
| User search and filters | **Mocked:** searches sample user fields and filters by role and status. An empty state offers a reset action. |
| User details | **Mocked:** opens an inline detail panel for the selected fictional user. |
| Verification review | **Mocked:** marks a sample request as “Reviewed (demo),” updates local activity and the displayed pending count, and shows confirmation. It does not inspect credentials or approve a real organization. |
| Notifications | **Mocked:** displays a sample admin notice. |
| Sidebar links | **Placeholder:** users, doctors, pharmacies, verification, activity logs, and settings route to `/admin/[section]`. |

The interface performs no real user management, account suspension, provider
verification, or administrative operation.

## Placeholder route inventory

These pages are navigable demo placeholders, not functional feature modules:

- Patient: `/patient/records`, `/patient/appointments`,
  `/patient/prescriptions`, `/patient/wellness`, `/patient/profile`,
  `/patient/settings`
- Doctor: `/doctor/appointments`, `/doctor/patients`, `/doctor/records`,
  `/doctor/prescriptions`, `/doctor/profile`, `/doctor/settings`
- Pharmacy: `/pharmacy/prescriptions`, `/pharmacy/verification`,
  `/pharmacy/dispensing`, `/pharmacy/profile`, `/pharmacy/settings`
- Admin: `/admin/users`, `/admin/doctors`, `/admin/pharmacies`,
  `/admin/verification`, `/admin/activity-logs`, `/admin/settings`

The shared placeholder template identifies each workspace and links back to
its dashboard. Unknown section names return the Next.js not-found page.
