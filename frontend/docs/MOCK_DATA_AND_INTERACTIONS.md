# Mock data and interactions

## Data sources

All dashboard data is local, fictional example content defined in the
dashboard component files. There is no production dataset, backend read, or
write. Names use explicit sample/demo language, and IDs use fictional
`DEMO-*` formats.

| Portal | Local examples |
| --- | --- |
| Patient | Three health-record examples, two medication placeholders, sample appointment/metric values, and three recent-activity entries in [`patient-dashboard.tsx`](../components/patient/dashboard/patient-dashboard.tsx). |
| Doctor | Four sample appointments, four fictional patient profiles, three activity entries, and three workflow items in [`doctor-dashboard.tsx`](../components/doctor/dashboard/doctor-dashboard.tsx). |
| Pharmacy | Four fictional prescription rows, three dispensing rows with mock quantities, and activity entries in [`pharmacy-dashboard.tsx`](../components/pharmacy/dashboard/pharmacy-dashboard.tsx). |
| Admin | Nine fictional account rows, four verification requests, three activity entries, and fixed aggregate display values in [`admin-dashboard.tsx`](../components/admin/dashboard/admin-dashboard.tsx). |

Sample medication names are placeholders rather than treatment guidance.
Patient and provider names, dates, status values, IDs, counts, and quantities
must not be treated as real records. Some dashboard dates are fixed sample
strings; the Doctor and Admin date labels are derived from the runtime date
with a stable server snapshot.

## Local state behavior

React `useState` holds the controls and transient changes. `useMemo` derives
filtered lists where needed. State belongs to the mounted page component; a
full reload restores the initial in-source examples. There is no local
storage, session storage, cookie-based persistence, database, or API write.

| Portal | State-driven behavior |
| --- | --- |
| Patient | Record search; selected mood, energy, and sleep quality; local check-in confirmation; mobile menu; notification popover. |
| Doctor | Patient search; appointment status filter; mobile menu; notification popover. |
| Pharmacy | Prescription search/status filter; selected demo verification record and outcome; local verification result; local prescription/dispensing status and quantities; local activity entries; mobile menu and notifications. |
| Admin | User search and role/status filters; inline selected-user details; local request review status, message, pending count, and activity; mobile menu and notifications. |

The Pharmacy demo dispensing action adds four mock units per activation,
capped at the sample prescribed quantity. The Pharmacy verification result is
a user-selected simulated outcome; it is not calculated from a QR code or
prescription. The Admin review action changes only the displayed sample
request state.

## Persistence and limitations

- **Persists:** Nothing from these interactions is saved after reload or sent
  to a server.
- **Does not persist:** Wellness check-ins, changed sample statuses,
  verification results, dispensing quantities, search/filter choices, and
  notification state.
- **Not connected:** Authentication, user profiles, health records,
  appointments, prescriptions, pharmacies, verification services, and
  administrative systems.
- **No real clinical use:** The application does not process real medical
  data, perform medical decision-making, or complete healthcare transactions.

Do not enter real patient information into the demo. This frontend currently
does not connect to a production backend.
