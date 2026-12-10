# Mock data and interactions

For an item-by-item comparison with the requested portal features, see the
[Feature requirements audit](./FEATURE_REQUIREMENTS_AUDIT.md).

## Data sources

All dashboard data is local, fictional example content defined in dashboard
or Patient feature source files. There is no production dataset, backend
read, or write. Names use explicit sample/demo language, and IDs use fictional
`DEMO-*` formats.

| Portal | Local examples |
| --- | --- |
| Patient | Three detailed fictional record/report examples, two medication placeholders, fictional providers and appointment slots in [`patient-demo-data.ts`](../components/patient/patient-demo-data.ts); access-request, consent, access-history, appointment, and check-in examples in [`patient-demo-context.tsx`](../components/patient/patient-demo-context.tsx); dashboard summary and activity in [`patient-dashboard.tsx`](../components/patient/dashboard/patient-dashboard.tsx). |
| Doctor | Sample appointments, fictional patient profiles and dashboard activity in [`doctor-dashboard.tsx`](../components/doctor/dashboard/doctor-dashboard.tsx) and [`doctor-demo-data.ts`](../components/doctor/doctor-demo-data.ts); sample medical history/report previews and the initial demo prescription are fictional. Doctor-created notes, access requests, prescriptions, and extension requests are held in the shared demo store. |
| Pharmacy | Four fictional dashboard prescription rows, three dispensing rows, and sample activity in [`pharmacy-dashboard.tsx`](../components/pharmacy/dashboard/pharmacy-dashboard.tsx). Prescription-linked Pharmacy feature routes read the Doctor-issued fictional prescriptions, quantity, valid-through date, lifecycle state, and Patient consent from [`patient-demo-context.tsx`](../components/patient/patient-demo-context.tsx); local dispense transaction entries use the same store. |
| Admin | Nine fictional account rows, four verification requests, three activity entries, and fixed aggregate display values in [`admin-dashboard.tsx`](../components/admin/dashboard/admin-dashboard.tsx). |

Sample medication names are placeholders rather than treatment guidance.
Patient and provider names, dates, status values, IDs, counts, and quantities
must not be treated as real records. Some dashboard dates are fixed sample
strings; the Doctor and Admin date labels are derived from the runtime date
with a stable server snapshot.

## Local state behavior

React state holds transient controls; `useMemo` derives filtered lists where
needed. Patient workflows use the patient-scoped provider and a versioned
`localStorage` snapshot. Other portals keep their mock interactions in the
mounted page component. No state is sent to a server.

| Portal | State-driven behavior |
| --- | --- |
| Patient | Record search and selection; selected mood, energy, and sleep quality; check-in history; appointment booking; access-request decisions; consent duration and revocation; current status shown in seeded access-history events; mobile menu; notification popover. |
| Doctor | Patient search and appointment status filter; access requests and consent status; consent-gated record/report viewing; clinical note create/edit/save; prescription draft validation, review/signing simulation, status history, decorative QR preview, and treatment-extension requests; mobile menu and notification popover. |
| Pharmacy | The dashboard has transient search/status filters, user-selected simulated verification results, sample quantity updates, activity, mobile menu, and notifications. New feature routes use shared Doctor demo prescription status/quantity/validity and Patient prescription-sharing consent, manual code lookup, a simulated scanner selector, extension-request display, and validated local dispensing transactions with a ledger. |
| Admin | User search and role/status filters; inline selected-user details; local request review status, message, pending count, and activity; mobile menu and notifications. |

The existing Pharmacy dashboard demo dispensing action adds four mock units
per activation, capped at its sample prescribed quantity. Its verification
control is a user-selected simulated outcome, not calculated from QR or
prescription validation. The new `/pharmacy/verification` lookup instead
derives a demo result from shared Doctor prescription lifecycle/validity data
and active Patient consent. Its scanner-style selector does not use a camera
or decode the non-scannable Doctor QR artwork. The `/pharmacy/dispensing`
workflow accepts only signed, unexpired, non-revoked sample prescriptions
with active `Prescription sharing · Demo` consent, validates quantities
against the Doctor demo total, and records partial/complete transactions in
shared browser storage. `/pharmacy/prescriptions` displays long-duration
demo entries and Doctor-created extension requests without declaring refill
eligibility. The Admin review action changes only the displayed sample
request state.

Patient record/report details and access-history events are fictional
examples. Consent approvals, durations, and revocations update only local
demo state. Appointments use a fixed sample schedule baseline of December 9,
2026. Patient check-ins and booking/consent changes persist in browser
`localStorage`; the wellness chat transcript does not.

Doctor access requests and consent decisions share that same browser store
with Patient workflows. Doctor records are displayed only when the selected
fictional patient has active, unexpired demo consent for Dr. Maya Chen.
Doctor-created clinical notes, prescription drafts and lifecycle updates,
and treatment-extension requests persist in the same store. These consent
checks only gate the UI and mutators in this client demo; they are not actual
authorization, secure storage, or a clinical audit trail. The displayed
prescription signing is simulated and the QR-style art is non-scannable.
Pharmacy dashboard quantity updates and its “Demo complete” display remain
transient demonstrations, not dispensing transactions. The new Pharmacy
route transactions persist in versioned localStorage with a generated demo
transaction ID and remaining quantity; this is not an authoritative or
tamper-resistant ledger.

## Persistence and limitations

- **Persists in this browser only:** Patient access-request responses,
  consent grants/revocations, sample appointment bookings, and wellness
  check-in history; Doctor access requests, notes, prescription drafts/status
  history, and treatment-extension requests; and Pharmacy demo dispensing
  transaction history. This data is fictional and stored in a versioned
  `localStorage` snapshot shared by the portals; it is not secure storage or
  a backend.
- **Does not persist:** Wellness chat messages; record search and selection;
  appointment form selections; Doctor dashboard search/filter and notification
  state; search/filter choices and notification state in other portals; legacy
  Pharmacy dashboard verification/dispensing changes; and Admin dashboard
  changes.
- **Not connected:** Authentication, user profiles, health records,
  appointments, prescriptions, pharmacies, verification services, and
  administrative systems.
- **No real clinical use:** The application does not process real medical
  data, perform medical decision-making, or complete healthcare transactions.

Do not enter real patient information into the demo. This frontend currently
does not connect to a production backend. If browser storage is blocked or
contains invalid data, the Patient UI reports the issue and uses fictional
in-memory starter data without overwriting an unreadable saved value.
