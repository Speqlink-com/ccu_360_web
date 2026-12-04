# CCU360 workspace design

The 21 November 2026 refresh uses the existing CCU360 navy (`#082b4d`), teal (`#008f87`) and deep teal (`#006d69`). Dark navigation, restrained gradients, raised cards and a stronger canvas replace the pale dashboard treatment. Inter remains self-hosted.

## Structure

- `app/workspace.css` owns the workspace treatment. It is scoped to `.workspace`; facility-designed clinical document colours and the sign-in theme remain independent.
- `features/dashboard/overview-page.tsx` provides AHS, facility-administrator and employee overviews. Links lead to real modules. Data comes from authenticated, identity-scoped TanStack Query reads; sidebar preferences remain in the existing Zustand workspace store.
- Facility, employee, role and form lists are bounded previews, labelled with the number shown and their allowance. They are not presented as whole-platform totals. Patient registry totals come from the registry API. No trends, occupancy rates or activity figures are fabricated.
- Form previews use `journey/config/templates` and refresh on entry, focus or explicit refresh rather than polling complete template definitions. Other lightweight overview lists refresh every 30 seconds.
- Dashboard list headers and footers stay outside the scroll area. Lists, long tables and selected directory panels scroll independently; focusable regions support keyboard navigation. `Panel` accepts `scroll` for long lists. Clinical entry forms keep the normal page flow.
- Page guides and panel context are expandable. Field labels, validation, access errors, clinical provenance and confirmation flows remain available. Reception's introduction is a compact three-step workflow.
- The sidebar scrolls separately from account controls. Desktop collapse, the mobile drawer, Escape handling and focus restoration use the existing workspace state and focus management.

## Supplied artwork

`components/ui/icon.tsx` is the central asset map. It uses the supplied facility, bed, team, form, shield, location, settings, message, search, notification, sidebar-toggle and logout images from `public/icons`. Images retain their original colours and aspect ratio. Navigation icons have a consistent tile; simple directional controls retain the existing vector icons. No remote artwork service or new font dependency is required.

The unused `.next-integration-15fb98fe` build cache was removed after checking it had no open files. Other user build folders and supplied artwork were preserved.

## Verification

`npm run smoke:identity` includes `scripts/dashboard-check.mts`: real server-backed previews, supplied-image loading, a bounded synthetic facility preview (with keyboard scrolling when content overflows), keyboard scrolling, desktop collapse, mobile drawer/Escape, and horizontal-overflow checks at 390px. It saves AHS, facility-admin and clinical screenshots under `/tmp/ccu360-premium-*-desktop.png` and `*-mobile.png`. All fixture records and invitations are confined to the runner's owned disposable database; email delivery is disabled.

Run `npm test`, `npm run typecheck`, `npm run lint`, `npm run smoke:identity`, `npm run build`, then `npm run smoke:production`.

This visual update introduces no additional environment variables or backend migration. The shared-role release requirements in `DOCUMENT_STUDIO.md`, including backend migration 0010 before web, still apply when releasing those pending changes together.

Verified on 21 November 2026: 70 web tests passed; TypeScript and the optimized production build passed. ESLint reported no errors and one existing PostCSS configuration warning. The full real-browser/FastAPI suite passed dashboard layout and scrolling, form editing/publishing, reception, shared nursing access, clinical attestation, document exports, shifts, cross-tab identity boundaries, geofencing and realtime communication. Standalone production checks passed for authentication redirects, security headers, disabled demo endpoints, CSRF rejection and local assets.

## December integration alignment

The 4 December review adds a facility **Care operations** workspace with separate rota, workflow/integration, assistant-policy and Output360 views, replacing the unrelated controls previously appended to Departments & care teams. It retains the existing primary colours, supplied artwork, full-width shell and scoped workspace styling. Patient identity remains visible above the shared ledger tools, and collapsed tools mount only when first opened. See [WEB_INTEGRATION_REVIEW.md](WEB_INTEGRATION_REVIEW.md) for the real API and browser review scope and remaining acceptance limits.


## Rota planner redesign — 4 December 2026

The facility Care operations rota view now opens a full-width planner rather than editing a complete schedule inside a narrow drawer. The supplied `roa.jpeg` informed the staff-by-date matrix, compact facility shift codes and weekend columns. CCU360 navy/teal, supplied icons, larger control text, raised surfaces and bounded scroll regions keep it consistent with the workspace.

- Schedule library cards lead to month/week grids or a chronological list. Staff search, care-team and duty filters update visible duty totals and daily staff coverage together. The staff column and calendar headers remain sticky inside the table region; mobile controls wrap and the calendar scrolls within its container.
- Selecting a duty or empty cell opens a focused editor for ordinary duties, on-call work, backup and leave. Leave removes clinical duty fields. Selecting a substitution preloads its team, specialty, shift code and interval. Replaced duties remain visible with a strike-through and do not contribute to active coverage. Validation checks complete replacement intervals, qualification declarations, shift codes, roles and interval bounds.
- Time inputs use the facility wall clock, independent of the administrator’s device timezone. Nonexistent or ambiguous DST times are rejected, while editing an existing repeated-hour duty preserves its offset. Changing the facility timezone preserves duty instants and converts their recorded offsets.
- Schedule setup owns names, shift codes, specialties, qualified staff and handover settings. Save/import/publication retain the existing API contracts and expected-version checks. The editor warns about unsaved navigation and offers an explicit reload when another administrator saves a newer draft.
- The review view shows directory completeness, invalid assignments, conflicts and the server publication switch. A disabled backend feature remains visibly unavailable; this web design phase does not enable publication, import or notifications, and does not change backend endpoints or environment variables.

TanStack Query continues to own identity-scoped server data. Unsaved draft edits are component-local and are not persisted to browser storage. Rota styling lives in `features/workforce/rota/rota.css`; shared clinical document styles are unchanged.

The browser design review uses an isolated loopback API with synthetic staff and schedules, with external API fetches blocked for that preview process. It verifies the desktop planner, search totals, week/list switching, adaptive leave fields, draft-save state and disabled publication. A 390 × 844 viewport review checks the responsive planner and calendar layout. This is a UI review; real production publication remains a separate backend acceptance step.

Verified for this redesign: 89 web tests pass, TypeScript and the optimized production build pass, and ESLint reports only the existing PostCSS default-export warning. Production smoke checks cover authenticated-route redirects, session/CSRF boundaries, disabled demo endpoints, security headers and local asset delivery.


The backend integration adds a Published rota tab with a read-only calendar and an authoritative version-bound server readiness check before approval. The approval request uses the reviewed active-head version; the backend still revalidates under its publication transaction. Client checks remain guidance, with backend staff/team eligibility authoritative.

Real FastAPI browser acceptance also verified MFA, facility selection, draft discovery, server readiness, manager approval and the read-only published revision. Its records were confined to an owned disposable database; API requests used the restricted runtime role and outbound application API requests were redirected to that local fixture process. Explicit gateway route/method and version-query tests cover the new endpoints.
