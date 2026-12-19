# Patient-first workspace

The staff workspace presents patients, current recorded information and outstanding work. Product workflow names and numbered journey stages are not navigation concepts for staff. Facility administrators retain a separate workspace for staff, teams, rota, templates and facility access.

## Clinical interaction

- The dashboard lists currently accessible patient encounters and opens a recent information panel. Patient switching discards the previous patient's assistant answer.
- A patient opens on Overview. Observations, attributable updates, actions, consultations, the complete patient file and history have separate controls.
- Clinical updates use the existing professional comment contract: only new interpretation, changes and plans are entered. These are posted under the acting author's identity; they are not represented as signed structured assessments. Structured assessments retain draft and password-confirmed attestation. Existing observations are read from their source, never automatically copied or attested.
- Section write permission comes from the current server response. Other departments' sections remain readable. Task updates remain restricted to the responsible team in both the UI and owning backend.
- Briefings are bounded recent projections, not a complete medical history or autonomous clinical advice. Values show observation time, source author and verification/dispute state. Professional updates retain their literal interpretation text in the briefing. Patient questions render their returned measurements, notes and outstanding task data with source details. Full notes and observation histories remain accessible separately.
- TanStack Query owns remote state; patient and form selections are local component state. The existing scoped Zustand stores retain shell and communication preferences. Patient records and assistant answers are not persisted to browser storage.

## Staff location access

A single active facility opens automatically after sign-in. Multiple facilities still require an explicit selection. Staff location verification starts automatically and renews while the page is visible. Browser/device location permission is still required; the application cannot silently grant it.

The browser waits for a fresh, sufficiently precise fix instead of submitting an old first fix. Position age is checked on the device and mapped to the challenge's server clock using elapsed monotonic time. The backend returns `server_time` on worksite status, challenge and grant responses. It still rejects stale samples, consumed challenges, expired grants and uncertainty circles extending outside a site. No location coordinates are persisted by this change. Any internet connection remains permitted; provider administrators remain exempt.

A failed check stops automatic retries, shows a concise explanation and offers a deliberate retry. Session rotation or a server worksite denial starts a new check. Pending location acquisition is cancelled when the scoped provider unmounts.

## Deployment and acceptance

No new configuration keys or database migrations are required. Patient summaries require existing `AGENT_BRIEFINGS_ENABLED=true`; supported patient questions additionally require `AGENT_ASSISTANT_ENABLED=true`. Disabled capabilities keep the patient file available. These flags do not enable model/PHI egress. Deploy the backend first and verify its health before publishing the web app. Keep production configuration in the existing full dotenv secret; no new secret keys are needed for this release.

Validation for this change:

- Web lint, TypeScript, unit/contract checks and production build.
- Backend worksite and patient-briefing suites, isolated PostgreSQL/Redis and restricted runtime role; migration rehearsal detects no new operations.
- Browser review of the facility dashboard with the provided testing administrator; nurse sign-in and automatic location acquisition; sessions subsequently signed out.
- Clinical display, assistant question/answer, patient switching and department read-only controls reviewed with an isolated loopback fixture API and synthetic patients. No production clinical writes.
- Patient record checked at 390 px and 1440 px viewport widths with no document-level horizontal overflow.

Physical successful location UAT remains necessary on a device inside an approved site: this browser could not obtain a location fix. Existing department/profession templates and site policies were not modified for the review.
