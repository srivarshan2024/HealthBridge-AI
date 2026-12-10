# Portals and features

This document distinguishes rendered UI from real service behavior. The
dashboards contain fictional examples; a visible control or workflow does not
mean that a healthcare or administrative operation is connected.

For the detailed source-verified checklist of Patient, Doctor, and Pharmacy
requirements, statuses, routes, evidence, and missing work, see
[Feature requirements audit](./FEATURE_REQUIREMENTS_AUDIT.md).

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
| `/patient/dashboard` | **Implemented demo UI** with a welcome panel, overview metrics, appointment and prescription summaries, searchable fictional record summaries, wellness check-in, recent activity, and access-request notification link/count. Booking, consent, and check-in summaries reflect shared local demo state. |
| `/patient/records` | **Implemented demo screen:** searches fictional records, selects a record, and displays its details and a sample report preview. No real records are loaded. |
| `/patient/access-requests` | **Implemented demo workflow:** shows fictional doctor access requests and lets the user approve or decline. Approval allows a 1/7/30/90-day demo duration and creates a local consent entry. It does not grant or control real access. |
| `/patient/consents` | **Implemented demo workflow:** displays scope, grant date, expiry and status; a confirmation dialog revokes an active demo grant. This changes browser demo state only. |
| `/patient/access-history` | **Implemented demo screen:** shows seeded fictional accessor, sample record, timestamp, and current demo consent status. It is not a real audit log. |
| `/patient/appointments` | **Implemented demo workflow:** selects a fictional provider, date, and available time slot; validates and confirms bookings. No appointment is sent to a provider. The schedule uses a fixed demo date baseline. |
| `/patient/prescriptions` | **Implemented demo screen:** shows fictional prescription details and a decorative QR-style pattern explicitly labeled non-scannable and not a credential. |
| `/patient/wellness` | **Implemented demo screen:** displays previous fictional check-ins, saves new check-ins locally, and offers a scripted chat response. The chat is not AI and is not retained after reload. |
| `/patient/profile`, `/patient/settings` | **Placeholder:** generic workspace pages; no profile management or preferences workflow exists. |
| Persistence | **Mocked:** consent decisions, durations, revocations, bookings, and check-ins persist in versioned browser `localStorage`. They are fictional, not secure storage, and not a backend. Chat and form selections are transient. |

Patient screens explicitly label simulated consent, access history,
appointments, check-ins, medical details, and QR-style content as demo-only.
The workspace is not connected to a provider or health record system.

**Checklist coverage:** 9 mock/demo-only workflows and 1 UI-only QR display;
0 production-integrated, partial, or missing. This does not imply real
medical data, authorization, AI, QR credentials, production persistence, or
backend integration.

## Doctor portal

| Area | Status and behavior |
| --- | --- |
| `/doctor/dashboard` | **Implemented demo UI** with sample summary metrics, today's schedule, a fictional patient list, recent activity, and sample workflow labels. It does not contain a detailed patient history, access/consent workflow, clinical notes editor, or prescription workflow. |
| Appointment status filters | **Mocked:** React state filters the sample schedule by all, upcoming, or completed status. |
| Patient search | **Mocked:** searches fictional names, demo IDs, and appointment/visit text. |
| `/doctor/patients`, `/doctor/patients/[patientId]` | **Implemented demo workflow:** selects a fictional patient, displays consent status/scope/validity, submits a local access request, and links to the Patient portal for approval or decline. |
| `/doctor/records` | **Implemented demo workflow:** shows fictional medical-history/report details and lets the doctor create, edit, and save local clinical notes only while the selected patient has active, unexpired demo consent. |
| `/doctor/prescriptions` | **Implemented demo workflow:** validates a fictional prescription draft and medicine fields, supports pending-review and simulated signed-demo lifecycle states, displays non-scannable QR-style artwork, and records a fictional treatment-extension request. Protected details and actions are gated by local demo consent. |
| View actions | **Implemented demo navigation:** patient links navigate to generated sample-patient routes; the records link opens the consent-gated records screen. |
| Notifications | **Mocked:** opens a sample schedule notice. |
| Sidebar links | `/doctor/patients`, `/doctor/records`, and `/doctor/prescriptions` open the demo workflows above. `/doctor/appointments`, `/doctor/profile`, and `/doctor/settings` remain placeholders. |

All Doctor screens use fictional data. Access requests, patient approval,
consent validity, and record gating share local browser state with the Patient
portal; this is not authentication or server-enforced authorization. Notes,
prescription drafts, lifecycle state, simulated signing, and treatment
extension requests also persist only in that browser's demo store. The QR-style
art is non-scannable and contains no credential. The signed-demo state is not
a cryptographic or legally valid signature. The interface does not provide
diagnosis or treatment recommendations.

**Checklist coverage:** 9 mock/demo-only workflows and 1 UI-only QR preview;
0 production-integrated, partial, or missing. This does not imply real
authorization, medical-record storage, prescribing, digital signing,
pharmacy transmission, or backend integration.

## Pharmacy portal

| Area | Status and behavior |
| --- | --- |
| `/pharmacy/dashboard` | **Implemented demo UI** with fictional prescription/dispensing lists, quantities, summary metrics, a simulated verification panel, and a short recent-activity timeline. |
| Search and status filters | **Mocked:** filter the in-memory sample prescription queue; a clearable empty state is provided. |
| QR verification demonstration | **Mocked:** selecting a sample prescription and a verified/unverified outcome displays a simulated result. No camera is accessed and no QR code or real prescription is scanned. This is not a QR scanning interface or a prescription validation service. A verified demo outcome can change that sample row's local status. |
| Dispensing controls | **Mocked:** “Advance demo” changes the sample dispensed quantity by four units (up to its sample prescribed amount), updates the sample remainder/status, and adds a local activity item. Reaching the sample total displays “Demo complete.” |
| Notifications | **Mocked:** opens a sample pharmacy notice. |
| `/pharmacy/prescriptions` | **Implemented demo workflow:** shows Doctor-issued fictional prescription details, status, quantity, validity date, active consent state, and linked treatment-extension requests. Longer course duration is descriptive only, not a refill-eligibility decision. |
| `/pharmacy/verification` | **Implemented demo workflow:** provides a scanner-style selector that simulates a scan without camera access, plus manual code lookup over shared local Doctor prescription state. It displays eligible, not-signed, expired, revoked/discontinued, and consent-required outcomes. Unknown codes show a not-found message. |
| `/pharmacy/dispensing` | **Implemented demo workflow:** allows a confirmed fictional partial or complete dispense only for signed, in-date Doctor demo prescriptions with active Patient prescription-sharing consent. Quantity is bounded by the sample total and prior demo transactions; a local ledger records transaction ID, amount, and remaining quantity. |
| Sidebar links | Prescription queue, verification, and dispensing open the demo workflows above. Pharmacy profile and settings remain placeholders. |

Doctor-created prescription status, quantity, valid-through date, and
treatment-extension state are shared through the same browser-local store as
Patient consent decisions. Pharmacy workflows require the Doctor demo
prescription to be signed and in date, and the Patient's active consent to
include the prescription-sharing demo scope. This is a client-side simulation,
not pharmacy authorization. The scanner is decorative/simulated; no QR is
decoded. No prescription is checked, verified, or dispensed in a real pharmacy
workflow.

The existing Pharmacy dashboard's local quantity and completion controls
remain intact. They use separate in-memory fictional sample rows; the new
prescription-linked workflow and ledger use shared persistent demo state.

**Checklist coverage:** 10 mock/demo-only workflows; 0 partial or missing.
The scanner-style selector is not a scanner. This does not imply real
prescription validation, expiry policy, refill eligibility, dispensing,
inventory synchronization, or backend integration.

## Original feature checklist totals

| Portal | Mock/demo only | UI only | Partial | Missing |
| --- | ---: | ---: | ---: | ---: |
| Patient | 9 | 1 | 0 | 0 |
| Doctor | 9 | 1 | 0 | 0 |
| Pharmacy | 10 | 0 | 0 | 0 |
| **Original 30** | **28** | **2** | **0** | **0** |

The Admin portal has interactive demo search, details, review, and
notifications, but static overview metrics and its section routes are UI-only
or placeholders. The expanded audit separately counts those Admin features
and platform navigation/authentication; its total is 44 requirements. See the
[feature audit](./FEATURE_REQUIREMENTS_AUDIT.md) for evidence and outstanding
work.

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

- Patient: `/patient/profile`, `/patient/settings`
- Doctor: `/doctor/appointments`, `/doctor/profile`, `/doctor/settings`
- Pharmacy: `/pharmacy/profile`, `/pharmacy/settings`
- Admin: `/admin/users`, `/admin/doctors`, `/admin/pharmacies`,
  `/admin/verification`, `/admin/activity-logs`, `/admin/settings`

The shared placeholder template identifies each workspace and links back to
its dashboard. Unknown section names return the Next.js not-found page.
