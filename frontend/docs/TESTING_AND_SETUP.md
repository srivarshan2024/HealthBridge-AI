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
- Patient `/patient/dashboard`: record search and empty state, notification
  popover, mood/energy/sleep selections, check-in confirmation, and links to
  patient placeholders.
- Doctor `/doctor/dashboard`: patient search and empty state, appointment
  status filters, notifications, sample view links, and workflow placeholders.
- Pharmacy `/pharmacy/dashboard`: queue search, status filters and empty
  state, both simulated verification outcomes, dispensing quantity/status
  update, notifications, and placeholder links.
- Admin `/admin/dashboard`: user search and empty state, role/status filters,
  inline user details, demo review state/count/activity update, notifications,
  and placeholder links.
- Placeholder routes: verify the section title, demo notice, section
  navigation, and return-to-overview link.
- Check that changed state resets on a full reload; no interaction is meant
  to save to a backend.

Previously sampled responsive widths were 1440, 1024, 768, 390, and 360 CSS
pixels. Browser tooling may report an effective viewport wider than the
requested value; compare the document's scroll width to its client width when
checking horizontal overflow.

## Manual accessibility review checklist

- Navigate every portal using keyboard only; confirm visible focus and a
  sensible tab order.
- Open mobile navigation by keyboard, verify focus moves into the drawer and
  stays within it, close it with Escape, and confirm focus returns to the
  menu toggle. Follow a link and confirm the drawer closes.
- Confirm each form control has an associated label and that empty,
  confirmation, and notification states are announced appropriately.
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
