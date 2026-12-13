# Initial Implementation Plan

_Last updated: 2026-12-13_

The phased plan for building the first version of Fakey from `docs/plans/initial-site-spec.md`. The site is built layer by layer, backend first: shared validation, then database, API, seed data and deploy pipeline, then the frontend piece by piece, then an end-to-end test and release. Deploys are manual and CI runs checks only (D-049). Every phase ends with tests that must pass before the next phase starts.

Out of scope: auth (`plans/authentication.md`) and theming (`plans/UI-theming.md`).

---

## Progress tracker

The agent updates this table at the end of every phase.

| Phase | Name | Status | Commit |
| ----- | ---- | ------ | ------ |
| 0 | Foundation and tooling | Done | 97f57c3 |
| 1 | Shared schemas | Done | fffdc2e |
| 2 | Backend: database and REST API (Parts 2a–2b) | Done | ef3e72b |
| 3 | Seed data and backend deploy (Parts 3a–3b) | Done | 1156f78 |
| 4 | Frontend: shell, overview and table (Parts 4a–4c) | Done | 8b6a349 |
| 5 | Patient drawer, end-to-end test and release (Parts 5a–5b) | Blocked (waiting on human): Part 5b deploy | |

Statuses: `Not started`, `In progress`, `Blocked (waiting on human)`, `Done`. For a phase in progress, note which part it's on (e.g. `In progress (Part 2b)`).

Phases 2–5 were originally ten separate phases and were merged to reduce overhead (D-049). Each keeps its original parts, which are the natural places to split a phase across sessions (rule 5).

---

## Execution rules for agents

These rules exist to limit **context rot** (details from earlier work drifting or being forgotten over a long session) and **hallucination** (confidently using APIs, flags or config that don't exist).

### Context

1. **One phase per session.** Start each phase in a fresh session. Don't carry a phase across sessions unless it's been split (see rule 5). Phases 2–5 are larger, so splitting them at a part boundary is expected if the session gets long.
2. **Read before you build.** At the start of every phase, read, in this order:
   - `AGENTS.md`
   - This file's "Execution rules", "Human action protocol" and the current phase's section (all of its parts)
   - The spec sections the phase lists under **Read first**
   - Everything in `docs/live/`
   - The **Handoff notes** at the bottom of this file
3. **Files are the memory, not the conversation.** Don't rely on remembering earlier phases. Re-read code and docs instead. Anything a later phase needs to know goes in the **Handoff notes** (short facts: versions chosen, gotchas, deviations), or in `docs/live/` if it describes the system.
4. **Stay inside the phase.** Don't start the next phase's work early, and don't refactor earlier phases' code unless the current phase requires it.
5. **If a phase gets long,** stop at a task boundary, commit, write a handoff note saying where to resume, and mark the phase `In progress`.

### Avoiding hallucination

6. **Verify every external API before using it.** Check Firebase, Data Connect, Mantine, mantine-datatable, TanStack, Zod, Express middleware and Playwright APIs against one of:
   - The official docs (fetch the page).
   - The installed package's type definitions in `node_modules`.

   Don't write calls from memory. Each phase lists its known **Verify first** items, but verify anything else you're unsure of too.
7. **Pin versions.** Install exact versions (`--save-exact`). Record any version-compatibility constraint in the Handoff notes, e.g. "library X requires Mantine Y".
8. **Prove risky integrations with a small spike first.** When a phase has a spike task, it must pass before the rest of the phase is built on top of it.
9. **Never invent config.** For `firebase.json`, `dataconnect.yaml`, GitHub Actions and the like, follow the official docs. Where a CLI generates config, prefer the CLI.

### When reality disagrees with the spec

10. **Stop and ask; don't improvise.** If the docs show the spec can't be built as written, or a library doesn't support something the spec needs:
    - Stop.
    - Explain the problem.
    - Ask the human with multiple-choice options.

    Don't quietly pick a different design.
11. **New significant decisions** go in `docs/decisions.md` as pending, and the human gives the justification (see `AGENTS.md`).
12. **Update the spec** when the human approves a change, so the spec never disagrees with the code.

### Quality gates

13. **Never weaken a test to make it pass,** never skip or disable failing tests, and never lower a coverage threshold without the human's approval.
14. **A phase is done only when** all of these hold:
    - Lint, typecheck and every test pass locally (and in CI from Phase 0 on).
    - The phase's **Exit criteria** are met.
    - `docs/live/` is updated for anything the phase changed.
    - Any human check is confirmed.
    - The progress tracker and Handoff notes are updated.
    - The work is committed.
15. **Commit** with Conventional Commit messages (e.g. `feat(api): add patient list endpoint`). Commit at least at the end of each phase. Pushing to `main` triggers CI, so push only once all checks pass locally.
16. **Never touch production** (deploying, seeding, writing data) except in the phases and steps that say so, and only after the human confirms.

---

## Human action protocol

Steps marked **🧑 HUMAN ACTION** need the human: signing in, Firebase or Google Cloud console settings, GitHub secrets, approvals, or looking at the site in a browser. When the agent reaches one:

1. **Stop and notify the human** with:
   - What's needed and why.
   - Exact numbered steps, with links and commands in their own code blocks.
   - What to report back.
2. **Wait** for the human to confirm. Mark the phase `Blocked (waiting on human)` if the session ends first.
3. **Verify the result** where possible (e.g. run `firebase projects:list` after login) before continuing.

The agent never enters credentials, creates keys or approves billing itself.

Steps marked **🧑 HUMAN CHECK** are validation: the human looks at something, usually in a browser, and confirms it behaves as described. Each one comes with a checklist.

### All human steps at a glance

| Phase | Type | What |
| ----- | ---- | ---- |
| 0 | Action | Log in to the Firebase CLI. Confirm the Firebase project ID. Install Java if the emulators require it. |
| 0 | Action | Approve pushing to GitHub. |
| 3 (Part 3b) | Action | Run the first production deploy (it may ask to create Data Connect / Cloud SQL). |
| 3 (Part 3b) | Check | Open the production API URL in a browser. |
| 3 (Part 3b) | Action | Approve seeding production. |
| 5 (Part 5a) | Check | Run through the whole-frontend checklist locally in a browser. |
| 5 (Part 5b) | Action | Run the production deploy. |
| 5 (Part 5b) | Check | Final acceptance test of the live site. |
| 5 (Part 5b) | Action | Approve moving the spec to `docs/implemented/`. |

---

## Confirmed values

Numbers the spec left open, confirmed by the human.

| Value | Confirmed | Notes |
| ----- | -------- | ----- |
| Rate limit | 300 requests / minute / IP | Generous for normal use with debounced search. The seed script throttles under it: about 1,500 requests in about 5–6 minutes. |
| Request body limit | 10 KB | One patient is well under 1 KB. |
| Search text max length | 100 characters | |

---

## Phase 0: Foundation and tooling

**Goal:** an empty but fully wired monorepo, where lint, typecheck and tests all run locally and in CI.

**Read first:** spec sections *Local development and deployment*, *Testing → Tools*, *Testing → CI and deploys*.

**Verify first:**
- Node 22 support in Cloud Functions (official docs).
- Current npm workspaces behavior.
- The Firebase CLI version, and that it can be installed as a dev dependency (`firebase-tools`) so its version is pinned.
- Whether the emulators the project needs (Functions, Data Connect, Hosting) require Java.

**Tasks:**
1. Root `package.json` with npm workspaces `web`, `functions` and `shared`. `engines.node` set to 22, `.nvmrc` at 22.
2. TypeScript base config (`tsconfig.base.json`, strict mode) extended by each workspace.
3. ESLint (typescript-eslint; React Hooks rules for `web/`) and Prettier. Root scripts `lint`, `format`, `typecheck`, `test`.
4. Vitest configured in each workspace, plus a root script that runs them all. One placeholder test per workspace, to prove wiring.
5. `.gitignore` (node_modules, build output, `.env*` except `.env.example`, emulator data, coverage), `.env.example`, `.editorconfig`.
6. `firebase-tools` as a root dev dependency. `.firebaserc` pointing at the human's project ID.
7. GitHub Actions workflow `ci.yml`, on push and pull request: install, lint, typecheck, test, `npm audit` (fail on high and critical). Deploy steps come in Part 3b.
8. A root `README.md` with setup steps (filled out more in later phases).

**🧑 HUMAN ACTION:**
1. Run `npx firebase login` (opens a browser sign-in) and confirm it worked.
2. Give the Firebase project ID.
3. If Java is required and `java -version` fails, install a JDK.
4. Approve the agent pushing to `main` on GitHub, so CI runs.

**Tests / exit criteria:**
- `npm run lint`, `npm run typecheck` and `npm test` pass at the root.
- `npx firebase projects:list` shows the project.
- The CI workflow runs green on GitHub.

---

## Phase 1: Shared schemas (validation core)

**Goal:** the single source of truth for validation: shared Zod schemas, tested exhaustively. Nothing else depends on external services yet, so this layer is fast and low-risk to build.

**Read first:** spec sections *Validation rules*, *Input security*, *List parameters*, *Errors*, *Testing → Test layers 1* and *Security tests*.

**Verify first:**
- The installed Zod major version and its API (string checks, `.strict()`, refinements, ISO date handling, `z.infer`).
- Which Zod major version `mantine-form-zod-resolver` supports. Part 5a depends on this, so pin a compatible Zod now and record it in the Handoff notes.

**Tasks:**
1. `shared/` package exports:
   - Constants: statuses, state codes (50 states, DC, PR, GU, VI, AS, MP), page sizes, sortable columns, the search length cap, and date bounds.
   - Schemas:
     - `PatientCreateSchema`
     - Duplicate-check helpers: normalizing the match key (first + last + DOB) and the address, and building the `dedupeKey`, for the API to use
     - `PatientUpdateSchema` (partial, but with at least one field, plus a required `version`)
     - `ListQuerySchema` (search, searchMode, status, sort, order, page, pageSize, with defaults)
     - Response types
   - Inferred TypeScript types.
2. Character rules, exactly per the spec:
   - Names: Unicode letters, spaces, hyphens, apostrophes and periods.
   - Address: letters, numbers, spaces and `. , # - ' /`.
   - All fields: trimmed, with control characters rejected.
3. Date of birth rules:
   - It's a calendar date string (`YYYY-MM-DD`), never a timestamp.
   - It's between `1900-01-01` and today, inclusive.
   - "Today" is computed at validation time, not fixed when the module loads.
4. A helper that turns Zod errors into the spec's error shape: `{ error: { code, message, fields } }`.
5. A shared **injection payload list** (`shared/test/payloads.ts`) for reuse by the API tests in Part 2b.
6. A build setup so `functions/` and `web/` can import `shared/`.

**Tests / exit criteria:**
- **Boundary tests** for every rule:
  - Name lengths of 0, 1, 25 and 26 characters.
  - Dates of birth: 1899-12-31, 1900-01-01, today and tomorrow (use a fixed fake clock).
  - ZIPs: 4, 5 and 6 digits, letters, and leading zeros.
  - Every allowed state code, plus invalid ones.
  - Every allowed and disallowed character, per field.
  - Unknown fields, whitespace trimming and wrong types.
- The injection payload suite is rejected (or safely accepted only where it's literal text in search).
- Property-based tests with fast-check: nothing accepted contains `<` or `>`, and valid inputs pass and produce the same output when parsed again.
- **Coverage on `shared/` is 100%,** with the threshold enforced in its Vitest config.

---

## Phase 2: Backend: database and REST API

**Goal:** the Data Connect database and the Express REST API, running and tested on the local emulators. Built in parts, in order; each part's exit criteria must pass before the next part starts.

### Part 2a: Database (Data Connect)

**Goal:** the Postgres schema and every database operation the API needs, running on the local emulator and proven with a spike.

**Read first:** spec sections *Database schema*, *List parameters*, *Input security → SQL injection*. Also `docs/live/database.md`.

**Verify first** (in the official Data Connect docs; these are the highest-risk unknowns in the project):
- Schema syntax: `@table`, UUID primary key defaults, the `Date` vs `Timestamp` types, enum support, server-set timestamps (e.g. `request.time`), and foreign keys between `PatientStatusHistory` and `Patient`.
- How a **Cloud Function calls Data Connect operations,** e.g. the Admin SDK and its methods for running predefined operations with variables.
- Filtering:
  - Case-insensitive partial match (`contains` vs `pattern`/`ilike`).
  - Whether `%` and `_` are escaped automatically or need escaping by the API.
  - `_or` across several fields.
  - Filtering on null (`deletedAt`).
- **Dynamic sorting:** can `orderBy` be passed as a variable? If not, the fallback is one operation per allowlisted sort column.
- Offset and limit pagination, and getting a total count (e.g. aggregate `_count`).
- **Transactions:** can a mutation update a patient and insert a history row together in one transaction (e.g. `@transaction`)?
- How the Data Connect emulator runs locally (embedded Postgres or a separate install).
- Case-insensitive **exact** matching (for the duplicate check).
- **Unique constraints** on a nullable column (for `dedupeKey`, D-039), and what error the API gets when one is violated.
- **Conditional updates** for optimistic locking (D-040): updating only where `id` and `version` match, and how to tell whether a row was actually updated.

**Tasks:**
1. **Spike first (rule 8):**
   - Create a minimal `Patient` table and one query and one mutation.
   - Run them on the emulator from a tiny Node script, the same way the API will.
   - Confirm partial-match search, dynamic sorting, count, transactions, the unique `dedupeKey` constraint and version-conditional updates work as needed.
   - Write what you learned in the Handoff notes. **If anything the spec relies on isn't supported, stop and ask (rule 10).**
2. Full schema in `dataconnect/` matching `docs/live/database.md`: `Patient`, `PatientStatusHistory` and the `PatientStatus` enum.
3. Operations, with every value passed as a variable and never built by string concatenation:
   - List patients: filters, search (name or address mode), status, sort, pagination, excluding deleted.
   - Count patients for the same filters.
   - Stats: total non-deleted and count per status.
   - Get a patient by ID (non-deleted).
   - Find non-deleted patients matching a first name + last name + date of birth (case-insensitive), optionally excluding one ID, for the duplicate check.
   - Get status history by patient ID, newest first.
   - Create a patient (with its `dedupeKey`) together with the initial history row (one transaction).
   - Update a patient only if its `version` matches, incrementing `version` and inserting a history row when the status changed (one transaction).
   - Soft delete: set `deletedAt` and clear `dedupeKey`.
4. Emulator config in `firebase.json`, with an npm script to start it.

**Tests / exit criteria:**
- Integration tests run every operation against the emulator: create, read, update, status history, soft delete, search in both modes (including `'`, `%` and `_` as literal text), every sort column in both directions, the default order, pagination, counts and stats.
- `docs/live/database.md` matches the real schema exactly.

### Part 2b: REST API

**Goal:** the Express API on Cloud Functions, implementing every endpoint and rule in the spec, tested thoroughly against the emulator.

**Read first:** spec sections *API* (all of it), *Input security*, *Duplicate patients*, *Concurrent edits*, *Database schema → Rules*, *Testing → Test layers 2* and *Security tests*.

**Verify first:**
- How to export an Express app as a 2nd-gen HTTPS function in `us-central1` (official docs).
- `express-rate-limit`'s current API, and Express's `trust proxy` setting for requests arriving through Firebase Hosting (so the real client IP is used).
- Express body size limits.
- The **bundling approach** that includes `shared/` in the functions deploy (e.g. esbuild or tsup), and how the Firebase CLI expects the built output.

**Tasks:**
1. `functions/` app setup:
   - Express app factory, so tests can create the app without starting a function.
   - The `/api/v1` router.
   - `trust proxy`.
   - JSON body parsing with the size limit.
   - Rate limiter.
   - Error handling and a 404 handler.
2. Validation middleware using the shared schemas for request bodies and query strings, returning the spec's error shape.
3. The seven endpoints from the spec, calling only the Part 2a operations. Deleted or missing patients return `404` everywhere. `PATCH` writes a history row only when `status` actually changes.
4. Duplicate check on `POST` and `PATCH`, per the spec's *Duplicate patients* section: `409 DUPLICATE_PATIENT` for an identical patient (never overridable), `409 POSSIBLE_DUPLICATE` with the matches for a different address, and saving when `?confirmDuplicate=true` is sent. A unique-constraint violation on `dedupeKey` from the database is also returned as `DUPLICATE_PATIENT`.
5. Optimistic locking on `PATCH` (spec *Concurrent edits*): a stale or missing `version` returns `409 EDIT_CONFLICT` or `400`.
6. Errors: `400`, `404`, `409`, `413`, `429`, `500`. A `500` never exposes internal details.
7. The build bundles `shared/` into the functions output.
8. The Functions emulator serves the API locally at the same paths as in production.

Use the **Confirmed values** table for the rate limit, body limit and search length cap.

**Tests / exit criteria:**
- Supertest integration tests (with the emulator) for every endpoint and status code:
  - The error shape and per-field errors.
  - Every query-parameter allowlist, pagination and page sizes.
  - Both search modes, the status filter, sorting and the default order.
  - Soft delete (`404` afterwards, and hidden from the list and stats).
  - History written on create and on status change only.
  - `429` once the rate limit is exceeded, and `413` for oversized bodies.
  - Every duplicate and concurrent-edit case in the spec's API test list, including simultaneous identical creates (exactly one succeeds) and simultaneous edits with the same `version` (exactly one succeeds).
- The injection payload suite is run against every endpoint that takes input.
- Property-based test: any valid patient is created, then fetched, and comes back unchanged.
- **API coverage of at least 90%,** enforced.
- A manual `curl` against the Functions emulator returns the expected JSON.
- `docs/live/architecture.md` describes the backend as built.

---

## Phase 3: Seed data and backend deploy

**Goal:** the seed script, then the backend deployed to production (by a manual `firebase deploy`) and seeded. Built in parts, in order; each part's exit criteria must pass before the next part starts.

### Part 3a: Seed script

**Goal:** a reproducible script that loads the 1,000 fictional patients through the API, plus a small-seed mode for tests.

**Read first:** spec section *Seed data* (all of it).

**Verify first:** the `@faker-js/faker` API (seeding, person and location helpers) in the installed version.

**Tasks:**
1. `scripts/seed/`:
   - A generator that uses Faker with a fixed seed and mixes in hand-written edge cases for every row of the coverage table.
   - It checks every record against the shared schemas before sending.
2. A loader that sends requests to a configurable API base URL (emulator or production):
   - `POST` each patient.
   - `PATCH` some patients through status progressions.
   - `DELETE` about 20 patients.
   - Throttled under the rate limit, with progress output and retries on `429`.
3. A double-seed guard: check `GET /patients/stats` and stop if any patients exist.
4. A `--small` mode (about 50 patients that still cover the key edge cases) for the end-to-end test.

**Tests / exit criteria:**
- **One summary coverage check** (not a test per rule): a single test generates the data set and asserts that every row of the spec's coverage table is met, including the namesake and twin pairs and no exact duplicates.
- The generator is deterministic: the same seed gives the same output, apart from the "today" date boundary.
- Running a full seed against the emulator finishes, `GET /patients/stats` shows the expected counts, and a second run is refused by the guard.

### Part 3b: Backend deploy

**Goal:** the backend running in production, reached through the Hosting rewrite, and seeded. Deploys are run manually with `firebase deploy`; CI only runs checks (D-049).

**Read first:** spec sections *Deploys*, *Config and secrets*, *API → Infrastructure*.

**Verify first:**
- The Hosting `rewrites` syntax for 2nd-gen functions (function ID and region).
- How `firebase deploy` provisions the Data Connect service and Cloud SQL instance (and whether there's a free trial or tier choice), and what it asks interactively.
- Strict-mode schema migration for Data Connect deploys.

**Tasks:**
1. `firebase.json`: Hosting serves a placeholder `index.html`, with a rewrite from `/api/**` to the function in `us-central1`. Functions and Data Connect deploy config.
2. Production config: any secrets through `defineSecret` / Secret Manager, documented in `.env.example` and the README.
3. An `npm run deploy` script that builds and runs `firebase deploy` (Data Connect in strict mode, Functions, Hosting), documented in the README.
4. **🧑 HUMAN ACTION: first deploy.** The agent gives the exact command and what to expect, including any prompts for creating the Data Connect service and Cloud SQL instance in `us-central1`. The human runs it and reports the result.
5. **🧑 HUMAN CHECK:** open `https://<project-id>.web.app/api/v1/patients/stats` in a browser and confirm it returns JSON (all counts 0).
6. **🧑 HUMAN ACTION:** approve seeding production. Then the agent runs the seed script against the production URL.

**Tests / exit criteria:**
- Production `GET /api/v1/patients/stats` returns the expected seeded counts, and `GET /api/v1/patients` returns a page of patients.
- A request with an invalid query parameter in production returns the `400` error shape (routing and validation both work).
- `docs/live/architecture.md` documents the deployed setup (URLs, region, manual deploy flow).

---

## Phase 4: Frontend: shell, overview and table

**Goal:** the React app shell, the overview section and the full patient table, against the local API. Built in parts, in order; each part's exit criteria must pass before the next part starts. There's no human browser check in this phase (D-049): the agent checks each part itself in its own browser, and the human checks the whole frontend at the end of Part 5a.

### Part 4a: Frontend foundation

**Goal:** the React app shell: providers, API client, URL state and the page layout, talking to the local API.

**Read first:** spec sections *Page layout*, *Frontend → Libraries, Data fetching, Table state in the URL*, *Local development*.

**Verify first:**
- **mantine-react-table's supported Mantine version.** Pin Mantine (core, dates, charts, form, notifications) to the major version it supports, and record this in the Handoff notes. If it only supports an older Mantine, flag it to the human before continuing. (Done: it didn't support current Mantine, so the table uses mantine-datatable on Mantine 9; see the Phase 4 Handoff notes.)
- Vite's dev server proxy config.
- TanStack Query's current API (`useQuery`, `placeholderData` / keeping the previous data, invalidation).
- The Mantine provider setup for the installed version.

**Tasks:**
1. `web/` Vite + React + TypeScript app. Vite proxies `/api` to the Functions emulator.
2. Providers: Mantine (with default theme, since theming is deferred), Notifications, TanStack Query.
3. A typed API client using the shared types. It parses the error shape into a typed error.
4. A URL state hook: reads and writes search, searchMode, status, sort, order, page and pageSize, validated with the shared `ListQuerySchema` so bad URLs fall back to defaults.
5. Page layout: the "Fakey" title, the overview placeholder and the table placeholder.
6. Date formatting helper for `DD-MMM-YYYY`. Calendar dates are never shifted by time zone.
7. A single `npm run dev` script that starts the emulators and the Vite dev server together.

**Tests / exit criteria:**
- Tests for the API client (success and error shape), URL state round-trips and the invalid-URL fallback, and the date formatter.
- The agent opens the app in its browser and confirms the title and layout render with no console errors.

### Part 4b: Overview section

**Goal:** the Patient Count and the status donut, driven by `GET /patients/stats`.

**Read first:** spec sections *Page layout*, *Display*, *Loading, empty and error states*.

**Verify first:** the `@mantine/charts` `DonutChart` API (data format, click handlers on slices, and the peer dependencies it needs).

**Tasks:**
1. Patient Count card: the total of non-deleted patients, in a large font.
2. Breakdown card: a donut with one slice per status and a consistent status-to-color map. The map is shared with the badges in Part 4c. Colors are placeholders until theming.
3. Clicking a slice sets `status` in the URL and resets `page` to 1.
4. Skeletons while loading, and an error toast with Retry if the request fails.

**Tests / exit criteria:**
- Component tests: the count renders, the donut gets the right data, and clicking a slice updates the URL.

### Part 4c: Patient table

**Goal:** the full patient table, with search, toggle, filter, tri-state sorting and pagination, all server-side.

**Read first:** spec sections *Patient table columns*, *Patient list tools*, *Toolbar*, *Display*, *Loading, empty and error states*.

**Verify first:**
- mantine-datatable's controlled, server-side sorting and pagination options.
- Its sort-removal setting, for the third click in tri-state sorting.
- How to make rows clickable.
- The page-size options setting.
- Its loading overlay.

**Tasks:**
1. Ten columns, in the spec's order. The Street column combines Street 1 and 2. Dates are formatted `DD-MMM-YYYY`. Status shows as a colored badge using the Part 4b color map.
2. All table state comes from and goes to the URL (Part 4a hook). Sorting cycles ascending → descending → off, and off means newest first.
3. Toolbar: a search box with a ~300 ms debounce, the Names/Address toggle, the status filter, and an **Add patient** button. Leave the button's action as a stub until Part 5a.
4. Pagination with page sizes 25, 50 and 100. Changing filters, search or page size resets to page 1.
5. Previous rows stay visible under a loading overlay while the next page loads. Skeleton rows on first load.
6. Empty states: "No patients yet" with **Add patient**, and "No patients match" with **Clear filters**.
7. Clicking a row opens the drawer. Stub it until Part 5a.

**Tests / exit criteria:**
- Key component tests: tri-state sort cycling, URL read and write, the search-mode toggle and both empty states.
- The agent checks the table in its browser against a seeded emulator: search in both modes, the status filter and donut click, sorting, page sizes, and refresh keeping the filters.
- `docs/live/site-behavior.md` describes the page, overview and table as built.

---

## Phase 5: Patient drawer, end-to-end test and release

**Goal:** the side drawer, one local end-to-end test with an accessibility scan, then the frontend deployed and accepted in production. Built in parts, in order.

### Part 5a: Patient drawer

**Goal:** view, history, create, edit and delete, in the side drawer.

**Read first:** spec sections *Patient operations*, *Viewing and editing a patient*, *Side drawer*, *Forms*, *Validation rules*, *Duplicate patients*, *Concurrent edits*, *Loading, empty and error states*.

**Verify first:**
- The `@mantine/form` API, plus `mantine-form-zod-resolver` working with the pinned Zod version (from the Phase 1 handoff note).
- The `@mantine/dates` `DateInput` options: min and max dates, `valueFormat`, and a custom date parser so typed `DD-MMM-YYYY` input is accepted.
- The searchable `Select` behavior for the state dropdown.
- The Mantine `Drawer` and `modals` / `Modal` APIs.

**Tasks:**
1. Drawer with three modes: **view** (details, status history newest first, Edit and Delete buttons), **edit** and **create**. Clicking a row opens view; **Add patient** opens create.
2. Form built with `@mantine/form` and the shared Zod schemas:
   - Inline errors.
   - The date of birth `DateInput` limited to 01-Jan-1900 through today, accepting typed `DD-MMM-YYYY`.
   - A searchable state dropdown that jumps to the match as you type.
   - A status dropdown.
   - Edits send only the changed fields (`PATCH`), plus the `version` they started from.
3. API `fields` errors are shown on the matching inputs.
4. Closing with unsaved changes asks "Discard unsaved changes?".
5. Delete: a confirm dialog ("Delete Jane Smith?"), then a soft delete, a toast, the drawer closes, and the list and stats refresh.
6. After create or edit: a success toast, and the list, stats and history refresh.
7. Duplicate handling: on `POSSIBLE_DUPLICATE`, show the matches with **Save anyway** (resends with `?confirmDuplicate=true`) and **Cancel**. On `DUPLICATE_PATIENT`, show that the patient already exists and don't save.
8. On `EDIT_CONFLICT`, show "This patient was changed by someone else" with **Reload**.
9. Save is disabled, with a loading indicator, while a save is in progress.

**🧑 HUMAN CHECK: the whole frontend,** locally (`npm run dev`, then open `http://localhost:5173` with the emulator seeded):
- The title, Patient Count and donut show, and clicking a donut slice filters the table.
- All 10 columns show in order. Search "mit" (Names) and a city or ZIP (Address) both work, as do the status filter, every column's three-click sort, and page sizes 25/50/100.
- Refreshing keeps the filters, and the back button works.
- Adding a patient works, invalid input shows inline errors, and typing a date like `14-Mar-1988` works.
- Opening a row shows details and history, and editing the status adds a history row.
- Closing with unsaved edits asks to discard. Deleting asks to confirm and lowers the count.
- Re-entering an existing patient (same name, DOB and address) is refused; with a different address it warns and **Save anyway** works.

**Tests / exit criteria:**
- Key component tests: inline form errors (client and API), both duplicate responses, the edit-conflict message, the discard dialog, and the delete confirm.
- `docs/live/site-behavior.md` covers the drawer.

### Part 5b: End-to-end test, deploy and release

**Goal:** one local end-to-end test proving the whole system works together, then the finished first version live in production.

**Read first:** spec section *Testing*, and this plan's Handoff notes.

**Verify first:**
- Playwright setup with a `webServer` that starts the emulators and the app.
- The `@axe-core/playwright` API.

**Tasks:**
1. **One local Playwright happy-path test** against the emulators with a `--small` seed: add a patient, find them by search, edit their status, and delete them. It includes **one axe accessibility scan** of the main page with the drawer open; fix any violations found. It runs with `npm run test:e2e`, locally only (not in CI).
2. Confirm the `shared/` (100%) and API (90%) coverage thresholds are still enforced. There is no frontend coverage gate (D-049).
3. The deploy script also builds and deploys the web app to Hosting.
4. **🧑 HUMAN ACTION: deploy.** The human runs `npm run deploy` and reports the result.
5. **🧑 HUMAN CHECK: acceptance test** on `https://<project-id>.web.app`: rerun the Part 5a checklist against production, and check that opening a shared link restores the same view.
6. Final docs pass: the README covers setup, local development, testing, seeding and deploys, and every big decision made during implementation is logged with the human's justification.
7. **🧑 HUMAN ACTION:** approve moving `initial-site-spec.md` and this plan to `docs/implemented/`. Then the agent moves them.

**Exit criteria:**
- The end-to-end test and axe scan pass locally, and CI is green.
- The acceptance test passes.
- Every phase in the tracker is marked `Done`, and the specs are archived in `docs/implemented/`.

---

## Handoff notes

Short facts that later phases need: versions pinned, compatibility constraints, spike findings, deviations from the spec (with the human's approval) and where to resume a split phase. Newest at the bottom.

### Phase 0 (2026-12-12)

- **Versions (exact pins):** Node 22 (local 22.24.0, npm 10.9.9), TypeScript 6.0.3, ESLint 10.17.0, `@eslint/js` 10.0.1, typescript-eslint 8.75.0, eslint-plugin-react-hooks 7.1.1, globals 17.15.0, Prettier 3.10.2, Vitest 5.1.2, `@types/node` 22.20.8, firebase-tools 15.39.0.
- **TypeScript is held at 6.x:** typescript-eslint 8.75.0 supports TypeScript `>=4.8.4 <6.1.0`. TypeScript 7 (the native Go port) is out, but don't upgrade until typescript-eslint supports it.
- **Vitest 5 needs Node `^22.12.0`.**
- **Node 22 on Cloud Functions:** deprecated 2027-04-30, decommissioned 2027-10-31 (Google's runtime table). The human chose to keep 22. Firebase's docs set the runtime with `engines` in `functions/package.json`, or `"runtime": "nodejs22"` in `firebase.json`, which takes precedence.
- **Java:** not needed. Of the emulators, only Realtime Database, Firestore and part of Storage use Java. The Data Connect emulator runs a built-in PGlite (PostgreSQL 17) and needs Node 18+. Java 11 is installed on the human's machine anyway; the suite's minimum is JDK 11. Part 5b doesn't need `setup-java` in CI for Functions, Hosting or Data Connect.
- **Data Connect is now branded "SQL Connect"** in Firebase's docs; the old URLs still work.
- **Firebase project:** ID `finni-take-home`, number 720009693703, set in `.firebaserc` (`projects.default`). The human's CLI is logged in.
- **npm audit:** firebase-tools 15.39.0 depends on `tar` 7.x, which has high-severity advisories that can't be fixed (fixed only in tar 8.0.2+). CI audits production dependencies only (`--omit=dev`). Re-check when firebase-tools updates.
- **TypeScript config:** module `ESNext` with `moduleResolution: Bundler`, because the API will be bundled (Part 2b) and the web app built by Vite. Each workspace sets `types` explicitly, since TypeScript 6 defaults it to `[]`.
- **ESLint** uses typed linting (`projectService`): every linted `.ts` file must be in a workspace `tsconfig.json` `include`. Root `*.js` config files use the default project.
- **Local npm 11 (Node 24)** has an install-scripts allowlist and skips `re2` and `protobufjs` install scripts (both pulled in by firebase-tools). That's harmless so far. Under Node 22 (npm 10) they run normally.
- **CI:** the first run on `main` (97f57c3) was green: https://github.com/pakmonsterr/hanna_pak_finni_take-home/actions/runs/49024669052. It uses `actions/checkout@v7` and `actions/setup-node@v7`, with `node-version-file: .nvmrc` and the npm cache.

### Phase 1 (2026-12-12)

- **Versions (exact pins):** Zod 4.6.7 (a dependency of `shared/`), fast-check 4.11.0 and `@vitest/coverage-v8` 5.1.2 (dev dependencies of `shared/`).
- **Zod and the form resolver (for Part 5a):** `mantine-form-zod-resolver` 1.3.0 (the latest) has the peer dependency `zod >=3.25.0` and exports two resolvers: `zodResolver` for Zod 3 and **`zod4Resolver` for Zod 4**. Use `zod4Resolver`. It calls `parse` from `zod/v4/core` synchronously, so the schemas must stay free of async refinements. Check `@mantine/form`'s own peer range when installing it (9.9.1 needs React `^19.2.0`).
- **Zod 4 API notes:** `z.strictObject`, `.overwrite()` for in-place normalization, `.superRefine`, `z.iso.date()` (rejects impossible dates such as `2023-02-29`), `z.flattenError` and `z.treeifyError`. Don't use `z.coerce.number()` on query parameters: it turns `''` into `0` and `['2']` into `2`. `ListQuerySchema` parses numbers from strings with a regex instead.
- **Importing `shared/`:** `web/` and `functions/` depend on `"@fakey/shared": "0.0.0"`. The package has no build step; its `exports` map `.` to `./src/index.ts` and `./test/payloads` to `./test/payloads.ts`. The Part 2b bundler (esbuild) must bundle `@fakey/shared` and `zod` into the function, not mark them external.
- **"Today":** the API's default schemas (`PatientCreateSchema`, `PatientUpdateSchema`) use `todayInLatestZone` (UTC+14). The web form must build its own with `createPatientSchemas(todayInLocalZone)`.
- **Schema outputs:** `middleName` and `street2` come out as `null` when empty. In an update, a field left out stays out of the result (so the API leaves it unchanged), while `null` or `''` clears it. Update results always include `version`.
- **Errors:** use `validationError(zodError, 'Invalid patient data')` for 400s. Unknown keys appear in `fields` as "Unknown field"; whole-body problems (not an object, nothing to update) become the top-level `message`. `fields` is built with a `Map`, because writing `constructor` or `__proto__` onto a plain object misbehaves; Part 2b should keep any similar code on `Map` or `Object.hasOwn`.
- **Duplicates:** `checkDuplicates(candidate, existing, excludeId)` compares in memory, using the same normalization as `dedupeKey`. Part 2b has to fetch the candidates (non-deleted patients with the same normalized first name, last name and DOB) and then call it. Decide how in Part 2a/3: for example, a stored `matchKey` column, or a case-insensitive query followed by filtering with the helper.
- **Not done here, for Part 2b:** escaping `%`, `_` (and `\`) in search terms. Verify Data Connect's `ilike` escape behavior first. A schema for the `:id` path parameter (UUID) wasn't added; decide 400 vs 404 for malformed IDs in Part 2b.
- **Payloads:** `@fakey/shared/test/payloads` exports `REJECTED_TEXT`, `SEARCH_LITERAL`, `SEARCH_REJECTED`, `LITERAL_NAME_TEXT` (SQL-shaped but valid names, which must round-trip unchanged through the API), `WRONG_TYPES` and `EXTRA_FIELDS`.
- **Local Node:** the default `node` on the human's machine is 24 (npm 11). Phase 1 ran installs and tests with Homebrew's Node 22 (`/opt/homebrew/bin`), to match CI and `.nvmrc`.

### Phase 2, Part 2a (2026-12-12)

- **Versions (exact pins):** `firebase-admin` 14.6.0 (needs Node `>=22`), a dependency of `functions/`. The Data Connect emulator binary that firebase-tools 15.39.0 downloads is `dataconnect-emulator-3.4.30`.
- **Config:** service `fakey`, location `us-central1`, connector `api`, Cloud SQL instance `fakey-fdc`, database `fdcdb` (`dataconnect/dataconnect.yaml`, written from the CLI's own `init` template). Phase 3 provisions the real instance with these names, or updates them.
- **How the API calls Data Connect:** `getDataConnect({ serviceId, location, connector })` then `executeQuery(name, variables)` / `executeMutation(name, variables)` (`functions/src/db/client.ts`). Admin calls bypass `@auth`, so every operation is `NO_ACCESS`. The SDK uses the emulator when `DATA_CONNECT_EMULATOR_HOST` is set. `executeGraphql` runs ad hoc GraphQL (used only by test cleanup).
- **Spike findings** (all verified on the emulator; the docs are silent on most):
  - `orderBy` can't be a variable in any form (`[Patient_Order!]`, `[Patient_Order!]!`, `Patient_Order!` are all rejected at compile time). A **nullable direction variable per column** works, and null entries are skipped, so one `ListPatients` covers every sort.
  - `contains` is **case-sensitive and doesn't escape** `%` or `_` (searching `%` matched every row). `pattern: { like, ignoreCase: true }` is case-insensitive (Unicode too, e.g. `él` matches `Él`) and honours backslash escapes. A lone trailing `\` is an error ("Invalid data"). The API escapes `\`, `%`, `_`.
  - A filter variable that is **omitted** is ignored, but a `like` pattern sent as **`null` is an error**. `eq: null` is fine. The API omits unused filters.
  - A `where` can't mix `_and`/`_or` with plain fields at one level; put everything inside `_and`.
  - `_count` works with `where`; selecting `status` with `_count` groups by status (missing statuses are absent, the API fills zeros).
  - `@transaction` is all-or-nothing (a failing second step rolled the first back). `response.patient_insert.id` passes the new ID to the next step.
  - `_updateMany(where: id + version + deletedAt null)` returns the **row count**, and `@check(expr: "this == 1", message: "EDIT_CONFLICT")` aborts the transaction. Two simultaneous edits with the same version: exactly one succeeds.
  - `@unique` on a nullable column works; NULLs don't clash. Two simultaneous identical creates: exactly one succeeds. The error is `data-connect/query-error` with message `violates SQL unique constraint: patient_dedupeKey_uidx (aborted)`.
  - `version_update: { inc: 1 }` and `updatedAt_expr: "request.time"` work inside `_updateMany` data.
  - IDs come back as **32 hex digits without dashes**; dashed and uppercase input are accepted. Invalid UUIDs and dates (`2023-02-29`) are rejected by Data Connect with a `query-error`.
  - Timestamps come back with microseconds (`…47.477841Z`).
  - The emulator (PGlite) uses **C collation**: `Zed` sorts before `adam`. Accepted as is (pending justification).
- **Human decisions this part** (via multiple-choice questions): duplicate candidates are fetched by date of birth and filtered with `checkDuplicates` (pending justification); default collation for sorting (pending justification); search text matches as a whole against each field (spec updated).
- **Production unknowns for Phase 3:** the error messages above were seen on the emulator only. `functions/src/db/errors.ts` matches them loosely (`/unique constraint/` + `/dedupe_?key/`, prefix `EDIT_CONFLICT`); re-check against Cloud SQL after the first deploy. Also check production's collation.
- **Tests:** `npm test -w functions` = `firebase emulators:exec --only dataconnect --project demo-fakey "vitest run"`; `test:unit` runs Vitest alone. Test files run one at a time (`fileParallelism: false`) because they share one database and reset it before each test.
- **Part 2b starting point:** the database layer `functions/src/db/` is ready for the API: `getPatient` returns `null` for missing or deleted patients; `updatePatient(id, version, fromStatus, fullFields)` takes the **merged full record** (the API reads the patient, applies the PATCH, runs the duplicate check, then writes); it throws `EditConflictError` / `DuplicateKeyError`.

### Phase 2, Part 2b (2026-12-12)

- **Versions (exact pins), `functions/`:** `firebase-functions` 7.4.0 (peer `firebase-admin` `^14`, depends on Express 5 types), `express` 5.3.0, `express-rate-limit` 8.7.6, `zod` 4.6.7 (same as `shared/`). Dev: `esbuild` 0.28.2, `supertest` 7.3.2, `@types/express` 5.0.6, `@types/supertest` 7.2.1, `@vitest/coverage-v8` 5.1.2, `fast-check` 4.11.0.
- **Function:** `onRequest({ region: 'us-central1' }, app)` from `firebase-functions/v2/https`, exported as `api`. Hosting passes the full path through (official docs), so routes include `/api/v1`. **Phase 3:** add the Hosting rewrite `{ "source": "/api/**", "function": { "functionId": "api", "region": "us-central1" } }`.
- **Deploy folder (pending justification):** `npm run build` writes `functions/dist/index.js` (esbuild, CJS; ~2 MB unminified, mostly zod) and `functions/dist/package.json` (only `firebase-functions` and `firebase-admin`). `firebase.json` `functions.source` is `functions/dist`, with a `predeploy` build. Phase 3: check that Cloud Build installs from that `package.json` without a lockfile, and consider `minify`.
- **Body parsing:** Cloud Functions and its emulator parse bodies **before** Express (JSON, text, urlencoded, raw; 32 MB limit; `req.rawBody` kept). `express.json`'s limit never runs there, so `http/body-limit.ts` measures `rawBody` (verified: an 11 KB body through the Functions emulator → our `413`). **Malformed JSON** is rejected by the platform's own parser with an HTML `400` (the emulator's includes a stack trace). The spec now notes this exception; Phase 3: check what production returns.
- **Rate limiter:** the Functions emulator gives `req.ip === undefined` (requests reach the worker over a local socket), which crashed express-rate-limit's default key generator (every request was a `500`; Supertest didn't show it). Fixed with `rateLimitKey()`: `ipKeyGenerator(req.ip)`, or one shared `unknown-ip` bucket. Its `keyGeneratorIpFallback` validation (a source-text heuristic) is disabled as a false positive. **Phase 3 (pending justification):** confirm `TRUST_PROXY_HOPS` behind Hosting with an IP echo (express-rate-limit's troubleshooting guide), and remember the in-memory store is per instance.
- **Decisions this part** (multiple-choice): malformed `:id` → `400` (spec updated); generated deploy folder; trust-proxy hop count, verified in Phase 3; edit-time duplicate check only when name/DOB/address change.
- **Responses:** `POST` → `201` + `Location`; `DELETE` → `204`; history → `{ data }` (`StatusHistoryResponse` added to `shared/src/responses.ts`, types only). `PATCH` with an unchanged status writes no history but still bumps `version`.
- **Tests:** 195 in `functions/` (Part 2a's 62 plus the API suites), coverage ~98.6% statements / ~95.7% branches against the enforced 90%. Gotchas: Node refuses a request whose URL is over its 16 KB header limit before the app runs (a `431` on Linux/CI, a closed connection on macOS); Express 5's simple query parser keeps `sort[]` as a literal key (still rejected as unknown); a request with both `Content-Length` and `Transfer-Encoding` is refused by Node itself.
- **Manual check:** `curl` against the Functions emulator (`npm run emulators -w functions`) returned the expected JSON for create, duplicate, list, stats, `413`, `400` and `404`.


### Phase 3 (2026-12-12)

- **Versions (exact pins), new `scripts/` workspace (`@fakey/scripts`):** `@faker-js/faker` 10.6.0 (needs Node `^22.13.0`), `tsx` 4.23.15 (runs the seed's TypeScript, including `@fakey/shared`'s extensionless imports), `vitest` 5.1.2. Root `npm run seed` forwards to it.
- **Seed:** `new Faker({ locale: [en_US, en, base] })` + `faker.seed(20261212)`; dates of birth come from `faker.number.int` over day numbers (not `faker.date`, whose output depends on the reference date). The output depends only on the seed and "today". Full seed: 1,404 requests; expected stats 980 (Inquiry 145, Onboarding 195, Active 492, Churned 148). `--small` is 50 patients (the 13 edge cases + 37 random), 2 deleted, for Part 5b.
- **Emulator run:** the full seed finished and matched the expected stats; a second run was refused by the guard. Wall time was 39 minutes because the Mac slept mid-run; keep the machine awake while seeding.
- **Deploy facts (firebase-tools 15.39.0, read from its source):** `firebase deploy` creates the Data Connect service and the Cloud SQL instance with no prompt (the no-cost trial, `db-f1-micro`, if unused). While the instance is `PENDING_CREATE` the SQL migration is skipped and writes go to a small temporary database, so a second deploy is needed once the instance is running. `schemaValidation: 'STRICT'` sits under `cloudSql` in `dataconnect.yaml`; when the schema differs, the CLI shows the SQL and asks (destructive changes are labelled). `npx firebase dataconnect:sql:diff` checks the database matches. The first Functions deploy enables APIs and asks how many days to keep container images (90 was chosen).
- **Production findings:**
  - **Trust proxy:** with `TRUST_PROXY_HOPS = 1`, every request through Hosting got a fresh rate-limit bucket (`req.ip` was Hosting's edge address, which varies). Set to **2** (human's choice); verified that the counter goes down through Hosting and a spoofed `X-Forwarded-For` doesn't reset it. On the direct function URL a client could spoof its IP; the app only uses the Hosting URL.
  - Malformed JSON gets the platform's plain HTML `Bad Request` page (no stack trace) in production.
  - **Collation:** production sorts linguistically (punctuation ignored, accents with their base letter), unlike the emulator's byte-wise order. See `docs/live/database.md`.
  - Still unverified in production: the database error messages for the `dedupeKey` clash and `EDIT_CONFLICT` (`functions/src/db/errors.ts`). The seed exercises neither, so check them in Part 5a/5b.
- **Production seed (approved by the human):** finished at the throttle (~270 requests/minute after a slow cold start); stats `{"total":980,"byStatus":{"INQUIRY":145,"ONBOARDING":195,"ACTIVE":492,"CHURNED":148}}`, matching the expected counts. `GET /patients` returns pages, and `?order=asc` alone returns the `400` error shape.
- **URLs:** site https://finni-take-home.web.app; API https://finni-take-home.web.app/api/v1; the function's own URL is https://api-i5koxidhcq-uc.a.run.app (not used by the app).

### Phase 4 (2026-12-12)

- **Table library swapped (the human's choice, an implementation detail rather than a logged decision):** the spec named mantine-react-table, but it doesn't support current Mantine. Its latest stable release, 1.3.4, peers on Mantine `^6` + Emotion; its 2.0.0-beta.9 (Feb 2025, no release since) peers on Mantine `^7.9`. Neither supports Mantine 8 or 9. Using it would have meant an old Mantine across the whole app or an unmaintained beta. The table uses **mantine-datatable 9.9.2** instead (actively maintained; peers: Mantine `>=9`, React `>=19`, `clsx >=2`), which supports controlled server-side sorting, pagination and row clicks. Spec and plan updated.
- **Versions (exact pins), `web/`:** `@mantine/core`, `hooks`, `charts`, `notifications` 9.9.1 (all need React `^19.2.0`; charts needs `recharts >=3.2.1`), `recharts` 3.11.3, `mantine-datatable` 9.9.2, `clsx` 2.1.1, `@tanstack/react-query` 5.108.7, `react`/`react-dom` 19.3.1. Dev: `vite` 8.4.2 (Node `^20.19 || >=22.12`), `@vitejs/plugin-react` 6.3.1, `@types/react` 19.3.3, `@types/react-dom` 19.3.0, `@testing-library/react` 16.3.3, `@testing-library/dom` 10.4.2, `@testing-library/user-event` 14.6.15, `jsdom` 31.2.0 (Node `^22.22.2`). Root: `concurrently` 10.1.0. **Part 5a** still needs `@mantine/form` 9.9.1, `@mantine/dates` 9.9.1 (+ `dayjs`) and `mantine-form-zod-resolver` 1.3.0 (peer `@mantine/form >=7`).
- **mantine-datatable gotchas:**
  - Sorting is controlled (`sortStatus` is required when sorting). Clicking a different column keeps the *previous* direction, so `onSortStatusChange` ignores the library's direction and uses `nextSort` (`web/src/table/sort.ts`). "Off" is `{ columnAccessor: '', direction: 'asc' }`, which matches no column.
  - `emptyState` sits in an overlay with `pointer-events: none`; its buttons need `pointer-events: auto`.
  - In jsdom, columns only render if `matchMedia('')` matches (each column's `visibleMediaQuery` defaults to `''`), and it calls `element.scrollTo`. Both are stubbed in `web/test/setup.ts`.
  - Long unbroken text (the seed's 100-character streets) stretches columns; Street and City wrap with `overflow-wrap: anywhere` and have set widths.
- **Never name a source folder `lib/`:** `.gitignore` and the ESLint config ignore `lib/` as build output, so files there are silently left out of git and lint (Phase 4's first push failed CI this way). Web helpers live in `web/src/utils/`.
- **DonutChart:** slice clicks via `pieProps.onClick(sector, index)` (Recharts 3 `Pie`); the index maps to `PATIENT_STATUSES`. Recharts draws nothing in jsdom, so the Overview test mocks `@mantine/charts`.
- **URL state:** no router. `useListQuery` (`web/src/state/url-state.ts`) uses `useSyncExternalStore` over `window.location.search` and `popstate`; updates `pushState` (search typing uses `replaceState`). Every update resets `page` to 1 unless it sets `page`.
- **Dev:** `npm run dev` starts the Data Connect + Functions emulators and Vite (http://localhost:5173), which proxies `/api` to `http://127.0.0.1:5001/demo-fakey/us-central1/api`. The emulator starts empty: run `npm run seed -- --small` (about 15 s) or the full seed.
- **Not built yet:** the drawer is a stub (`App.tsx`) that opens on row click and **Add patient**; Part 5a replaces it. The web app isn't built for Hosting yet (`hosting/` is still the placeholder); Part 5b adds `vite build` and points Hosting at it.
- **Browser check (agent, emulator with `--small` seed):** title/overview/table render with no console errors; name and address search, Clear filters, status filter, donut slice click (page reset), tri-state sort, page sizes, back button, refresh, invalid-URL fallback, page past the end, row click, and the error toast with Retry all behaved as specified.

### Phase 5, Part 5a (2026-12-12)

- **Versions (exact pins), `web/`:** `@mantine/form` 9.9.1, `@mantine/dates` 9.9.1 (peer `dayjs >=1`), `dayjs` 1.11.23, `mantine-form-zod-resolver` 1.3.0, `zod` 4.6.7 (same as `shared/`; the resolver imports `zod/v4/core`). `@mantine/modals` isn't used; the two dialogs are plain `Modal`s.
- **Resolver:** `zod4Resolver(schema, { errorPriority: 'first' })` so each input shows the first message, as the API does. Without it the last issue per path wins. `@mantine/form` 9 also ships its own `schemaResolver`; not used, to follow the plan.
- **Form values must be a `type`, not an `interface`:** the resolver's validate function takes `Record<string, unknown>`, which interfaces don't satisfy.
- **`DateInput` (Mantine 9):** values are `YYYY-MM-DD` strings. `valueFormat` takes our `formatDate` function; with a function, typed text is parsed only by `dateParser` (`web/src/utils/parse-date.ts`). Typed dates outside `minDate`/`maxDate` are ignored (not set) and revert on blur (`fixOnBlur`).
- **Select:** state uses `searchable`, `selectFirstOptionOnChange` and `autoSelectOnBlur`. In jsdom, Mantine's options have no accessible name, so tests find them with `findByText(…, { selector: '[role=option], [role=option] *' })`; the inputs have role `combobox`.
- **Modals over the drawer:** both default to z-index 200; the dialogs use 300. The drawer's `closeOnEscape` is off while a dialog is open.
- **Delete:** the deleted patient's detail and history queries are removed, not refetched (they would 404).
- **Browser check (agent, emulator with `--small` seed):** view + history, edit status (history row added), inline errors on empty Save, typed `12-Jul-1987`, state search, exact duplicate refused, possible duplicate + Save anyway, discard dialog (Cancel and X), delete confirm with toast and count drop. The browser pane's synthetic Escape key doesn't reach the page; Escape was checked with a dispatched `keydown` instead.

### Phase 5, change during the 5a check (2026-12-13): field-change history (D-051)

- **Model:** new `PatientFieldChange` table (one row per changed non-status field, old and new value as text). `PatientStatusHistory` is unchanged, so production's existing history survives the next deploy; the new table starts empty.
- **Writes:** both update mutations take `$changes: [PatientFieldChange_Data!]!` and run `patientFieldChange_insertMany(data: $changes)` in the same transaction. An empty list is fine (verified by the API tests). The API compares the merged fields with the stored ones, so re-sending unchanged values logs nothing.
- **Grouping:** every row from one mutation gets the same `request.time`, so the API groups status and field rows by `changedAt` into one entry per save; this also equals the patient's new `updatedAt` (asserted in the db tests).
- **API shape:** `GET /patients/:id/history` entries changed from `{ id, fromStatus, toStatus, changedAt }` to `{ changedAt, status, changes }`. The web app and tests were updated together; the seed script doesn't read history.
- **Deploy:** the schema change needs `npm run deploy` (Data Connect migrates the new table). Not deployed yet.

### Phase 5, Part 5b (2026-12-13)

- **Part 5a human check:** passed (2026-12-13), after moving the status filter left of the search box and adding field-change history (D-051).
- **Versions (exact pins, root dev dependencies):** `@playwright/test` 1.66.0, `@axe-core/playwright` 4.14.1 (peer `playwright-core >=1.0.0`, resolves to 1.66.0). Chromium is installed with `npx playwright install chromium`, not by `npm install`.
- **Config:** `e2e/playwright.config.ts`, run with `-c`. `webServer.url` is the stats endpoint through Vite's proxy, so it waits for both the app and the API. `reuseExistingServer: true`, so a running `npm run dev` is used; the seed refuses a non-empty database, so `global-setup.ts` seeds only when `total` is 0. The test uses a unique random last name, so it doesn't depend on the seed and can rerun. A failed run leaves its patient in the emulator (harmless; it restarts empty).
- **Axe findings, all fixed in the app rather than excluded:** mantine-datatable keeps its empty state in the page at opacity 0 even when rows exist (a hidden, focusable "Add patient"), so it's rendered only when there are no rows; the drawer, dialog and toast close buttons had no accessible name; the history heading skipped a level (h2 → h4, now h3 styled as h4); no `main` landmark; WCAG AA contrast failures from Mantine defaults (the human chose a minimal fix now over excluding the rule until theming): `primaryShade: 8`, `--mantine-color-dimmed` → gray.7 through `cssVariablesResolver`, and dark badge text.
- **Scan timing:** mid-animation colors fail contrast, so the scan waits for the history to load, the earlier toast to close and 500 ms more.
- **First deploy attempt failed (nothing deployed):** Data Connect's deploy check refuses a `_Data` variable without `@allow(fields: ..., maxCount: ...)` ("unbypassable requirements"). The emulator doesn't run this check, so tests and CI passed. Fixed by adding `@allow(fields: "patientId field fromValue toValue", maxCount: 9)` to `$changes` in both update mutations. `firebase dataconnect:compile` would catch it locally but reads the deployed schema, so it needs production access.
- **Hosting:** `public: web/dist`, `/api/**` → function, then `**` → `/index.html`. Headers: `**` `no-cache`, then `/assets/**` `immutable` for a year; the later match wins (checked in the Hosting emulator). The placeholder `hosting/` folder is removed. Root `build` now also runs `vite build`, so CI's build step covers the web app.
