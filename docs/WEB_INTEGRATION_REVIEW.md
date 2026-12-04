# CCU360 web integration review

Reviewed on 4 December 2026. The web repository was synchronized with `main` before implementation. All integration fixtures used disposable local PostgreSQL/Redis instances, synthetic users and a restricted API database role. No live messages, model calls or production data were used. The interface review was completed before the separately requested production release.

## Interface changes

- Facility administrators have a **Care operations** workspace accessible from the sidebar and dashboard. Rota/coverage, workflow integrations, coordination-assistant policies and Output360 each have a dedicated view. Departments & care teams now stays focused on departments, professions, shared roles and employee assignments.
- Operations views retain CCU360's navy/teal palette, self-hosted Inter, supplied local artwork, full available width, raised cards, responsive grids, larger form labels and keyboard-focusable scroll regions. A selected operations view is reflected in its URL and `aria-current` state. Unknown view names fall back to rota.
- Patient identity stays above the tools and full shared document: name, six-digit CCU360 number, facility IP number, care location and journey start are visible without opening the page guide.
- Reports, assistant reviews, result workflows and consultations mount when first expanded, preserving draft state on subsequent collapse. Collapsed tools no longer fetch all module data on initial ledger entry. Their backend permissions and activation gates remain authoritative.
- Connect360 keeps the same page heading and consistent mode selector for conversations and consultations. The conversation list stops polling while the consultation mode is selected.
- Dynamically loaded dashboard modules use the CCU360 section loader. Shared mutation helpers refresh scoped server data after optimistic conflicts or an unknown write outcome, so an uncertain response does not silently leave the screen stale.

Server data remains in identity/organization-scoped TanStack Query caches. Zustand remains for workspace and communication UI preferences; credentials and clinical records are not persisted into UI stores. Facility operations is rendered only for an active provider-administrator membership. Its backend endpoints continue enforcing authorization; hiding navigation is not the security boundary.

## Verification

- Web unit/gateway/state suite: 81 passing tests, including role navigation, safe view selection and proof that collapsed clinical tools do not mount.
- Production release preflight upgraded the PDF editor’s transitive DOMPurify dependency from 3.4.18 to pinned 3.5.1, addressing [GHSA-hrxw-jjj6-2g2j](https://github.com/advisories/GHSA-hrxw-jjj6-2g2j). The 81 tests, TypeScript, lint, production build and boundary smoke were rerun; both production and full dependency audits report zero vulnerabilities. The development-only cross-spawn dependency was also patched from 7.0.6 to 7.1.2; lint, all 81 tests, the production build and boundary smoke passed again.
- TypeScript, production build and ESLint: passed; ESLint retains the existing PostCSS anonymous-default-export warning.
- Production boundary smoke: authenticated route redirects, HttpOnly-session requirement, cross-origin mutation rejection, disabled demo endpoints, security headers and local CSS/logo delivery passed.
- Real BFF-to-FastAPI checks: all eight facility operations reads, clinician full ledger, nurse shared ledger plus administrative denial, and AHS facility directory passed. The compiled production server used a process-local test transport redirect to the owned loopback API; no application production origin restriction was relaxed or committed.
- Native Chrome visual review: facility-admin overview and four operations views; clinician overview and full ledger; receptionist registry, six-digit search, patient profile and arrival/history controls; AHS overview and paginated facility directory. Desktop collapse and facility-directory pagination were checked. The clinical ledger was reviewed at 390px phone width with navigation drawer and Escape handling. The final rebuilt operations screen was rechecked for aligned icon/title headers, its rota/coverage grid and report empty states.
- Browser console inspection on the ledger found an unrelated installed-extension error and resource-preload warnings; no application exception was observed in the reviewed workflow.

Development previews encountered macOS file-watcher failures and stalled compilation. The visual review therefore used the compiled standalone production build connected to the isolated test API. The review does not replace clinical UAT, live SMTP/SMS/storage-provider pilots or a complete multi-browser/accessibility certification. Final report generation, model execution and external integration dispatch remain gated by their existing backend settings.

## Deployment notes

No additional web environment variables or migration were added by this review. Existing backend modules and migrations through `0016_output360` are required when releasing the pending module implementation together. Verify backend readiness before publishing web changes. Production uses `https://ccu360.health` and `https://api.ccu360.health`; existing server-only proxy and worksite-secret handling is unchanged.

The older dashboard acceptance helper was aligned with the current time-of-day greeting, Refresh control and bounded five-facility preview. The rota acceptance helper now enters Care operations. These helper updates passed TypeScript/lint validation; the whole scripted identity acceptance suite was not rerun in this review. Disposable review containers and the review-only development caches were removed after verification.

## Production publishing and terminology

The backend production revision `da68dc4` was verified before publishing the web modules. Facility administrators enter **Care operations → Rota & coverage** for rota drafts, shifts and coverage; the same workspace contains workflow integrations, the coordination assistant and Output360. Import, publication and external execution continue to follow backend activation settings. Web navigation, headings, invitations, care-team labels and studio copy now use **Staff** and **Patient file studio**. Existing route paths and API contract names remain compatible.
