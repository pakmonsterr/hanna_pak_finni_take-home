# Decision Log

_Last updated: 2026-12-13_

A running record of project decisions and why they were made.

| ID    | Date       | Decision | Justification |
| ----- | ---------- | -------- | ------------- |
| D-001 | 2026-12-12 | Split `docs/` into `live/` (current architecture and site behavior), `plans/` (brainstorming and planning) and a single top-level `decisions.md`. | `live/` gives an easy reference and a source of truth for the live site. `plans/` keeps brainstorming separate so it can be exploratory without being mistaken for truth, and decisions don't need categorizing, so one file is enough. |
| D-002 | 2026-12-12 | Use Firebase for the database and hosting. | The interviewer recommended it, and it lets me show I can integrate different tools. |
| D-003 | 2026-12-12 | Build the backend as a REST API on Cloud Functions for Firebase. The frontend only calls the API, and only the API touches the database. | It shows a clear frontend → API → backend flow. |
| D-005 | 2026-12-12 | Build the frontend as a React single-page app with Vite. | React is feature-rich and it's what I use at my job. Vite reloads the app automatically as I make changes. |
| D-006 | 2026-12-12 | Use Mantine as the UI component library. | I'm already familiar with it, and it balances out-of-the-box features with customization. |
| D-007 | 2026-12-12 | Use Firebase Data Connect (Postgres on Cloud SQL) as the database. | It supports partial-match search (e.g. finding "Smith" from "mit"), which Firestore can't do natively.\* |
| D-008 | 2026-12-12 | Workflow: write one comprehensive site spec covering all behavior, then a phased implementation plan, then carry out the plan phase by phase. | A workflow I've used that works. It keeps me in the loop where it matters most (planning), and the build succeeds one step at a time, so there's less backtracking to find what broke. |
| D-011 | 2026-12-12 | Keep the current status on the patient and log every status change in a `PatientStatusHistory` table. | Supports audit and history tracking. |
| D-013 | 2026-12-12 | Support full create, view, edit and (soft) delete for patients, beyond the prompt's "enter and view". | Makes the app fuller and more realistic, and makes patient management easier. |
| D-015 | 2026-12-12 | Search, filtering, sorting and pagination happen on the server: the API passes them to Postgres and returns one page at a time. | Scalability and security. |
| D-016 | 2026-12-12 | Patient details are viewed and edited in a side drawer over the list, not on a separate page or in a modal. | Faster, and the list stays visible. Going back and forth to a separate page is annoying, and modals can get in the way of seeing other info on the page. |
| D-018 | 2026-12-12 | Treat all input as untrusted: the API enforces allowed characters, strict request shapes, allowlisted query parameters and parameterized queries, in addition to field validation. | Never trusting any input is good security practice. |
| D-021 | 2026-12-12 | Define validation as Zod schemas in a shared folder used by both the API and the frontend, and generate TypeScript types from them. | Integrates easily with TypeScript, and scales better than inline checks, despite the first-time setup cost. |
| D-029 | 2026-12-12 | Test thoroughly in layers with Vitest: exhaustive schema unit tests, API integration tests, an injection payload suite and property-based tests, with enforced coverage on `shared/` (100%) and the API (90%). The frontend gets key component tests plus one local Playwright happy-path test with an axe accessibility scan. | It's the most thorough approach: test early and often, especially when sensitive patient data is involved. |
| D-030 | 2026-12-12 | GitHub Actions runs lint, typecheck, tests and `npm audit` on every push and pull request. Deploys are run manually with `firebase deploy` (superseded the original CI-only deploys in D-049). | Keeps broken code out of production. Manual testing is easy to forget or skip, so automating it enforces quality. |
| D-034 | 2026-12-12 | Ship the first version without sign-in. Auth is planned separately in `plans/authentication.md`, to build if time allows. | Base functionality comes first. Auth is what I'd build next with more time. |
| D-038 | 2026-12-12 | Duplicate check on create and edit. Same first name + last name + date of birth at the same address is rejected, even if the middle name differs. At a different address the app warns, and the provider can save anyway. | Namesakes can exist: different people with the same name and birthday who live at different addresses. |
| D-039 | 2026-12-12 | Enforce "no exact duplicates" in the database with a unique `dedupeKey` column (set only while a patient is active), not just in the API's check. | Guards idempotency: two creates of the same patient should produce only one patient. |
| D-040 | 2026-12-12 | Guard concurrent edits with optimistic locking: a `version` number per patient, and `409 EDIT_CONFLICT` when an edit is based on a stale version. | Stops providers from silently overwriting each other's changes, and is lighter than locking a record while it's being edited. |
| D-049 | 2026-12-12 | Simplify the remaining build: merge the remaining phases, deploy manually instead of through CI, run one local Playwright test instead of a CI suite and production smoke test, drop the frontend coverage gate, use fewer human checkpoints, and lighten the seed tests. | Speeds up the remaining build, which was taking longer than expected. |
| D-051 | 2026-12-13 | Log every change to a patient's profile, not only status: a `PatientFieldChange` row (old and new value) per changed field, kept alongside `PatientStatusHistory`, and shown in the drawer as one history entry per save. | Providers need a full audit trail of how every field changed over time, not only status, e.g. for compliance and to catch mistakes. |
| D-052 | 2026-12-13 | UI theme (`implemented/UI-theming.md`): Bricolage Grotesque headings with Figtree body text, a warm off-white page, a plum-charcoal action color, and soft lilac-based status colors that follow the patient lifecycle (Inquiry yellow, Onboarding lilac, Active teal, Churned grey), all passing WCAG AA. | The fonts take inspiration from approachable healthcare sites like Hers. Lilac is a color I like, so I built the palette around it, aiming for cohesive, calm colors that are still distinct enough to be accessible and to work as status colors. |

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
