# Testing and setup

## Prerequisites

- Node.js `>=20.9.0`, matching the installed Next.js package's declared
  engine requirement.
- npm, to use the committed frontend lockfile. The project does not pin an
  npm version.

Run commands from the `frontend/` directory.

## Install and run

```bash
npm ci
npm run dev
```

The development server normally serves the application at
`http://localhost:3000`.

## Available npm scripts

These are the scripts declared in [`package.json`](../package.json):

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server. |
| `npm run build` | Create the optimized production build and perform its TypeScript checks. |
| `npm run start` | Serve the existing production build; run `npm run build` first. |
| `npm run lint` | Run ESLint. |

There is no `test` script or checked-in automated test suite at this time.

## Route and interaction checklist

Use fictional examples only. Check both direct navigation and sidebar/portal
links.

- Landing page `/`: section anchors, footer links, and the three portal cards.
- Patient `/patient/dashboard`: record search and empty state, access-request
  notification count/link, appointment summary updates, and wellness
  check-in confirmation.
- Patient `/patient/records`: search and empty state, record selection, and
  fictional report preview.
- Patient `/patient/access-requests`: approve and decline requests, choose
  durations, and verify consent grants appear in consent management.
- Patient `/patient/consents`: verify expiry/status, revoke a grant through
  the confirmation dialog, and confirm the linked access-history status
  changes to revoked.
- Patient `/patient/access-history`: verify fictional accessor, record,
  timestamp, and current demo grant status.
- Patient `/patient/appointments`: select a fictional doctor, date, and
  available slot; confirm booking; test past dates, unavailable slots, and
  duplicate slots.
- Patient `/patient/prescriptions`: switch sample entries and verify that the
  displayed QR-style graphic is explicitly non-scannable and not a credential.
- Patient `/patient/wellness`: save a check-in and verify it remains in the
  browser after reload; send a fictional chat message and verify the scripted
  response is not retained after reload.
- Doctor `/doctor/dashboard`: patient search and empty state, appointment
  status filters, notifications, and patient navigation.
- Doctor `/doctor/patients` and `/doctor/patients/[patientId]`: request demo
  access, follow it into the Patient request screen, approve/decline with a
  duration, and check pending/active/expired/revoked status and validity.
- Doctor `/doctor/records`: verify that history/report details and clinical
  notes remain hidden without active demo consent; with active consent, view
  sample history, create/edit/save a note, then revoke access in the Patient
  portal and verify those protected details are hidden again.
- Doctor `/doctor/prescriptions`: select a fictional patient; without consent,
  verify the protected workflow remains unavailable. With active demo consent,
  validate required medicine/dosage/frequency/duration fields, create a draft,
  move it through pending review and simulated signing, inspect the
  non-scannable QR-style artwork and status history, discontinue it, and
  submit a treatment-extension request.
- Pharmacy `/pharmacy/dashboard`: legacy queue search/status filters and
  empty state, both user-selected simulated verification outcomes, local
  quantity/status update, notifications, and navigation to feature routes.
- Pharmacy `/pharmacy/prescriptions`: verify Doctor-issued demo prescription
  details, lifecycle, total/remaining quantity, validity date, active sharing
  consent behavior, and linked treatment-extension/refill information.
- Pharmacy `/pharmacy/verification`: simulate a scan using the sample selector
  (no camera/QR decoding), manually enter a valid and invalid demo code, and
  check signed/unsigned, expired, revoked/discontinued, and
  consent-required results.
- Pharmacy `/pharmacy/dispensing`: validate quantity bounds and the required
  demo-confirmation checkbox; record partial then complete quantities; verify
  the remaining amount, completion message, and transaction ledger; ensure
  unsigned, expired, revoked, or consent-blocked prescriptions cannot be
  dispensed.
- Admin `/admin/dashboard`: user search and empty state, role/status filters,
  inline user details, demo review state/count/activity update, notifications,
  and placeholder links.
- Placeholder routes: verify the section title, demo notice, section
  navigation, and return-to-overview link.
- Patient demo consent, appointment, and check-in state should persist in
  that browser only. Doctor access, notes, prescriptions, and extension state
  plus Pharmacy demo dispense ledger state also persist in that shared demo
  store. Chat, Doctor dashboard filters, legacy Pharmacy dashboard controls,
  and Admin interactions reset on reload; none of these interactions saves
  to a backend.

Responsive checks must use the actual CSS viewport width reported by the
browser, not only the requested browser window size. Compare
`document.documentElement.scrollWidth` with `clientWidth` at 1440, 1024, 768,
390, and 360 CSS pixels.

## Recent manual Patient browser checks

The Patient demo routes were checked in a production preview at 1440, 1024,
768, 390, and 360 CSS pixels; no horizontal document overflow was observed.
Manual interactions verified record detail/report preview, access-request
approval and selected duration, consent revocation reflected in access
history, appointment confirmation, the non-scannable prescription QR-style
display, scripted chat behavior, and check-in history persistence across
reload. Chat messages reset on reload. The consent dialog received initial
focus, closed on Escape, and returned focus to its heading; the dashboard
notification popover showed the pending-request count and review link.

These are manual browser checks, not an automated test suite. They do not
replace testing the other portals, assistive technologies, or production
services.

## Recent manual Doctor browser checks

In a production preview, the Doctor access request was submitted, surfaced in
the Patient portal, approved with a selected duration, and used to unlock the
fictional record view. A clinical note was created, edited, and verified in
browser storage. A prescription draft was validated, advanced through
pending-review and simulated signed-demo states, and displayed with
non-scannable artwork; a treatment-extension request showed a pending demo
status. After Patient-side revocation, the Doctor records page hid both record
details and notes, and selecting that patient on the prescription page showed
the consent-required state. These are local mock workflows, not real access
control, signing, or prescribing.

The Doctor Patients, Records, and Prescriptions routes were checked at actual
CSS viewport widths 1440, 1024, 768, 390, and 360 pixels with no horizontal
document overflow. The mobile navigation opened, closed with Escape, and
returned focus to its toggle. Browser checks did emit a non-blocking font
preload warning; no Doctor feature-flow error was observed.

## Recent manual Pharmacy browser checks

In a production preview, the Pharmacy scanner selector returned a signed
fictional prescription result, and manual lookup showed available, expired,
revoked, and unknown-code outcomes. Revoking the Doctor's prescription-sharing
demo consent hid prescription details and left no records eligible to
dispense. The queue displayed fictional validity/quantity status and a linked
pending treatment-extension request.

A partial demo dispense and a final-quantity dispense updated the shared
ledger; the completion message remained visible after the completed record
left the eligible list, and ledger entries remained after reload. The
completion dialog initially focused Cancel, closed with Escape and returned
focus to the completion button, then reopened and recorded a confirmed
completion. Pharmacy feature routes (`/pharmacy/prescriptions`,
`/pharmacy/verification`, and `/pharmacy/dispensing`) were checked at actual
CSS viewport widths 1440, 1024, 767, 390, and 360 pixels; no horizontal
document overflow was observed. At 390 CSS pixels, Pharmacy mobile navigation
opened, moved focus into the sidebar, closed with Escape, and returned focus
to its toggle.

The landing page, Patient, Doctor, Pharmacy, and Admin dashboards, and Pharmacy
profile/settings placeholders loaded with their expected headings and main
landmarks. No browser console errors were observed in that smoke check. A
non-blocking font-preload warning was observed in the production preview.
These checks use fictional local demo state and do not test backend or
production healthcare services.

## Audit QA run

The audit browser run loaded 31 known landing, portal, feature, and placeholder
routes and found their expected page headings without browser console errors.
The production preview emitted a non-blocking font-preload warning.

Search for a nonexistent Admin demo user showed the empty-results message;
clearing search and filters restored all nine sample accounts. The Doctor role
filter returned two sample accounts, and the Suspended status filter returned
one. A Doctor prescription for Alex Morgan was revoked in demo state, remained
revoked after reload, and returned a Pharmacy “Revoked prescription” result
with no dispense action.

Responsive overflow checks covered the Patient, Doctor, Pharmacy, and Admin
dashboards plus Patient records, Doctor records, and Pharmacy verification.
There was no horizontal document overflow at the requested 1440, 1024, 768,
390, and 360 pixel targets; the browser exposed widths of 1440, 1025, 769,
390, and 360 CSS pixels respectively because of viewport scaling. This is a
smoke check, not a complete visual review of every route or device.

The demo date is fixed at `2026-12-09`, while the browser date during the audit
was `2026-12-10`. Date-driven examples can be stale and are not real scheduling
or prescription-validity rules.

## Manual accessibility review checklist

- Navigate every portal using keyboard only; confirm visible focus and a
  sensible tab order.
- Open mobile navigation by keyboard, verify focus moves into the drawer and
  stays within it, close it with Escape, and confirm focus returns to the
  menu toggle. Follow a link and confirm the drawer closes.
- Confirm each form control has an associated label and that empty,
  confirmation, and notification states are announced appropriately.
- Verify the consent confirmation dialog opens with focus inside, closes
  with Escape/cancel or confirmation, and returns focus to the consent
  heading after the revoked action.
- Inspect heading levels, landmarks, table headers/captions, link purpose,
  button names, and status text with a screen reader.
- Verify contrast for small and status-colored text against its actual
  background; do not rely on color alone to communicate status.
- Test browser zoom, narrow viewports, and reduced-motion preference.
- Confirm that mock/demo notices remain visible and understandable.

## Known warnings and limitations

- The build may warn that a parent-directory `package-lock.json` is outside
  the Git repository. The frontend has its own lockfile; do not move or remove
  either lockfile without confirming repository conventions.
- A non-blocking font-preload warning has been observed in browser checks.
- Build and lint do not replace browser, assistive-technology, or human
  accessibility review.
- This is a mock-only frontend with no production backend, authentication,
  database persistence, ABHA/FHIR integration, or real healthcare workflow.
