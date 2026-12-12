# Decision Log

_Last updated: 2026-12-12_

A running record of project decisions and why they were made.

| ID    | Date       | Decision | Justification |
| ----- | ---------- | -------- | ------------- |
| D-001 | 2026-12-12 | Split `docs/` into `live/` (current architecture and site behavior), `plans/` (brainstorming and planning) and a single top-level `decisions.md`. | `live/` gives an easy reference and a source of truth for the live site. `plans/` keeps brainstorming separate so it can be exploratory without being mistaken for truth, and decisions don't need categorizing, so one file is enough. |
| D-002 | 2026-12-12 | Use Firebase for the database and hosting. | The interviewer recommended it, and it lets me show I can integrate different tools. |
| D-003 | 2026-12-12 | Build the backend as a REST API on Cloud Functions for Firebase. The frontend only calls the API, and only the API touches the database. | It shows a clear frontend → API → backend flow. |
| D-004 | 2026-12-12 | Use TypeScript for both the frontend and the Cloud Functions API. | It's feature-rich and catches type bugs at compile time instead of at runtime. |
| D-005 | 2026-12-12 | Build the frontend as a React single-page app with Vite. | React is feature-rich and it's what I use at my job. Vite reloads the app automatically as I make changes. |
| D-006 | 2026-12-12 | Use Mantine as the UI component library. | I'm already familiar with it, and it balances out-of-the-box features with customization. |
| D-007 | 2026-12-12 | Use Firebase Data Connect (Postgres on Cloud SQL) as the database. | It supports partial-match search (e.g. finding "Smith" from "mit"), which Firestore can't do natively.\* |
| D-008 | 2026-12-12 | Workflow: write one comprehensive site spec covering all behavior, then a phased implementation plan, then carry out the plan phase by phase. | A workflow I've used that works. It keeps me in the loop where it matters most (planning), and the build succeeds one step at a time, so there's less backtracking to find what broke. |
| D-011 | 2026-12-12 | Keep the current status on the patient and log every status change in a `PatientStatusHistory` table. | Supports audit and history tracking. |
| D-012 | 2026-12-12 | Patient rows get a UUID primary key, `createdAt`/`updatedAt` timestamps and soft delete via `deletedAt`. | UUIDs for security. Soft delete supports audit and history tracking. |
| D-013 | 2026-12-12 | Support full create, view, edit and (soft) delete for patients, beyond the prompt's "enter and view". | Makes the app fuller and more realistic, and makes patient management easier. |
| D-014 | 2026-12-12 | The patient list gets partial-match name search, status filter, sorting and pagination. | Makes navigating the patient database easier. |
| D-015 | 2026-12-12 | Search, filtering, sorting and pagination happen on the server: the API passes them to Postgres and returns one page at a time. | Scalability and security. |
| D-016 | 2026-12-12 | Patient details are viewed and edited in a side drawer over the list, not on a separate page or in a modal. | Faster, and the list stays visible. Going back and forth to a separate page is annoying, and modals can get in the way of seeing other info on the page. |
| D-017 | 2026-12-12 | Single-page layout: app title, an overview section (patient count and status breakdown donut), then the patient table. | No need to over-engineer. It keeps things simple and readable. |
| D-018 | 2026-12-12 | Treat all input as untrusted: the API enforces allowed characters, strict request shapes, allowlisted query parameters and parameterized queries, in addition to field validation. | Never trusting any input is good security practice. |
| D-019 | 2026-12-12 | Route `/api/**` to the Cloud Function through a Firebase Hosting rewrite, so the frontend and API share one domain. | It keeps things simpler, with only one place to worry about security rules. |
| D-020 | 2026-12-12 | Use Express as the API framework inside the Cloud Function. | It's a widely used Node API framework, and the one Firebase uses in its docs and examples. |
| D-021 | 2026-12-12 | Define validation as Zod schemas in a shared folder used by both the API and the frontend, and generate TypeScript types from them. | Integrates easily with TypeScript, and scales better than inline checks, despite the first-time setup cost. |
| D-022 | 2026-12-12 | Add basic per-IP rate limiting to the API. | Easy protection from spam while the API has no auth. |
| D-023 | 2026-12-12 | Use TanStack Query for data fetching, caching and loading/error states in the frontend. | It's the standard, feature-rich option the assignment calls for, and it works well out of the box. |
| D-024 | 2026-12-12 | Use mantine-react-table for the patient table. | Tri-state sorting, pagination and loading states are built in. |
| D-025 | 2026-12-12 | Keep table state (search, filter, sort, page) in the URL query string. | Links can be shared, and filters aren't lost on an accidental refresh or navigation. |
| D-026 | 2026-12-12 | Build forms with `@mantine/form` using the shared Zod schemas. | It uses the shared Zod schemas and is Mantine's own form library. |
| D-027 | 2026-12-12 | Display all dates as `DD-MMM-YYYY` (e.g. `14-Mar-1988`). | It's the format clinical charts use, and spelling out the month removes the ambiguity between US and European day/month order (e.g. 03/04). |
| D-028 | 2026-12-12 | Seed 1,000 fictional patients with a fixed-seed Faker script that loads them through the API (throttled under the rate limit), into both the emulator and production. | Loading through the API doubles as an end-to-end check, and the seeded data gives a realistic view of the app. |
| D-029 | 2026-12-12 | Test thoroughly in layers with Vitest (schema unit, API integration, component), Playwright end-to-end tests with axe accessibility checks, an injection payload suite, property-based tests, and enforced coverage thresholds. | It's the most thorough approach: test early and often, especially when sensitive patient data is involved. |
| D-030 | 2026-12-12 | Run all checks in GitHub Actions on every push and pull request, and deploy to Firebase only from CI after every check passes. | Keeps broken code out of production. Manual testing is easy to forget or skip, so automating it enforces quality. |
| D-031 | 2026-12-12 | Organize the repo as an npm workspaces monorepo: `web/`, `functions/` and `shared/`. | Simple for a small project like this, and built into npm. |
| D-032 | 2026-12-12 | Use two environments: local Firebase emulators (with the Vite dev server) and production. No staging. | A project this small doesn't need staging, so keep it simple. |
| D-033 | 2026-12-12 | Enforce code quality with ESLint and Prettier, run in CI. | Industry-standard code quality enforcement. |
| D-034 | 2026-12-12 | Ship the first version without sign-in. Auth is planned separately in `plans/authentication.md`, to build if time allows. | Base functionality comes first. Auth is what I'd build next with more time. |
| D-035 | 2026-12-12 | Add `docs/implemented/`: specs move there from `plans/` once they've been fully built. Theming is planned separately in `plans/UI-theming.md`, to tackle after base functionality. | `implemented/` separates plans still in progress from ones already carried out, which are archived there. Theming is cosmetic, not functional, so it waits until the base functionality is built. |
| D-036 | 2026-12-12 | Deploy the backend to production (Phase 3) before building the frontend. The very first deploy may be run locally once if provisioning needs interactive confirmation. | Catches production backend issues earlier in development. |
| D-037 | 2026-12-12 | API limits: 300 requests/minute/IP, 10 KB request bodies and 100-character search text. | Based on the data model and expected usage, with some room to spare. |
| D-038 | 2026-12-12 | Duplicate check on create and edit. Same first name + last name + date of birth at the same address is rejected, even if the middle name differs. At a different address the app warns, and the provider can save anyway. | Namesakes can exist: different people with the same name and birthday who live at different addresses. |
| D-039 | 2026-12-12 | Enforce "no exact duplicates" in the database with a unique `dedupeKey` column (set only while a patient is active), not just in the API's check. | Guards idempotency: two creates of the same patient should produce only one patient. |
| D-040 | 2026-12-12 | Guard concurrent edits with optimistic locking: a `version` number per patient, and `409 EDIT_CONFLICT` when an edit is based on a stale version. | Stops providers from silently overwriting each other's changes, and is lighter than locking a record while it's being edited. |
| D-041 | 2026-12-12 | CI's `npm audit` fails only on high or critical advisories in production dependencies (`--omit=dev`). Dev-only tools such as `firebase-tools` are not audited. | `firebase-tools` is dev-only and never ships to production. |
| D-042 | 2026-12-12 | `shared/` (`@fakey/shared`) has no build step: its `package.json` `exports` point at the TypeScript source, and `web/` (Vite) and `functions/` (bundled in Phase 2) compile it as part of their own builds. | There's no compiled copy that can fall out of sync with the source, and it's simpler. |
| D-043 | 2026-12-12 | Merge the remaining implementation phases (originally 2–11) into five: backend, seed and deploy, frontend, drawer and quality, and release. Each merged phase keeps its original steps as parts. | Twelve phases was excessive. |
| D-044 | 2026-12-12 | The duplicate check finds its candidates by querying non-deleted patients with the same date of birth (indexed), then compares names and addresses in the API with the shared `checkDuplicates` helper. No stored match-key column. | _Pending: awaiting the human's justification._ |
| D-045 | 2026-12-12 | Sort text columns by the database's default collation, with no case-insensitive sort keys. The emulator (PGlite) sorts byte-wise, so uppercase sorts before lowercase locally; production Cloud SQL may use a locale-aware collation. | _Pending: awaiting the human's justification._ |
| D-046 | 2026-12-12 | Deploy the API from a generated folder, `functions/dist`: esbuild bundles the code with `@fakey/shared`, zod and express, and the build writes a `package.json` listing only `firebase-functions` and `firebase-admin`. `firebase.json` points `functions.source` there. | _Pending: awaiting the human's justification._ |
| D-047 | 2026-12-12 | The rate limiter finds the client IP through Express's `trust proxy` set to a numeric hop count (1 for now), to be verified against the deployed API behind Hosting in Phase 3. | _Pending: awaiting the human's justification._ |
| D-048 | 2026-12-12 | On edit, the duplicate check runs only when the normalized first name, last name, date of birth or address changes, so editing a confirmed namesake (e.g. a status change) doesn't warn again. | _Pending: awaiting the human's justification._ |

\* Firestore answers every query by reading one contiguous range of a sorted index, which keeps query speed tied to the number of results rather than the size of the collection. "Starts with" matches sit next to each other in that sorted order, so a range read finds them. "Contains" matches are scattered, which would need a full scan, and Firestore doesn't allow full scans. Postgres can scan the table or use a trigram index, so it supports `ILIKE '%mit%'` natively.

## Assumptions

- All patients are US residents, including US territories.
- There's no minimum age for patients.
- Every provider may see all patient data. No patients are hidden from particular providers.
- Each patient has exactly one address. There are no separate home, mailing or billing addresses.
- Patients can share a first name, last name and date of birth if they live at different addresses (e.g. namesakes). The app warns about these but allows them. An identical first name, last name, date of birth and address is treated as the same person and rejected (D-038).
- Only fictional data is stored, so HIPAA compliance (e.g. BAAs, access audit logs) is out of scope.
- Status can change in any direction, e.g. Churned → Active for a returning patient. There's no enforced order.
- Soft-deleted patients can't be restored from the app. Recovery would be done directly in the database.
- The app serves a single practice with one shared patient list. There's no separation between clinics or organizations.
- Scale is small: a handful of providers and up to a few thousand patients.
- Providers mainly use the app on desktop or laptop screens.
- The interface is English-only.
- Repeated create requests from network retries are rare at this scale. Disabling Save while saving covers double-clicks, and the duplicate guard catches the rest, so there are no idempotency keys.
