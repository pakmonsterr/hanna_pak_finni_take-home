# Initial Site Spec

_Last updated: 2026-12-12_

Draft spec for the first version of the patient management app, built up as brainstorming settles each question. Sections marked **TBD** are still open.

## Goal

A web app where providers can enter and view patient information, using fictional data only.

## Page layout (D-017)

The app is a single page, top to bottom:

1. **Title:** "Fakey" (a play on Finni) at the top of the page.
2. **Overview section**, two components side by side:
   - **Left: Patient Count.** The total number of non-deleted patients, in a large font.
   - **Right: Breakdown.** A donut chart showing how many patients are in each status. Clicking a slice filters the table to that status.
   - The overview always reflects all non-deleted patients. Table search and filters don't change it.
3. **Patient table:** the patient list with search, filter, sorting and pagination (see Features).

Theming (fonts, colors and other visual choices) is deferred until the functionality is in place. See `plans/UI-theming.md`.

## Patient data

Each patient record tracks:

- First, middle and last name: first and last required, middle optional
- Date of birth
- Status: one of `Inquiry`, `Onboarding`, `Active`, `Churned`
- Address: structured US address with street 1, optional street 2, city, 2-letter state and ZIP

Status changes are logged in a history table (D-011). Patients are soft-deleted rather than erased (D-012).

Full schema: see [Database schema](#database-schema) below. Once implemented, `docs/live/database.md` is the source of truth.

### Validation rules

| Field         | Rule |
| ------------- | ---- |
| First name    | Required, max 25 characters |
| Middle name   | Optional, max 25 characters |
| Last name     | Required, max 25 characters |
| Date of birth | Required, between Jan 1, 1900 and today (no future dates) |
| Status        | Required, one of `Inquiry`, `Onboarding`, `Active`, `Churned` |
| Street 1      | Required, max 100 characters |
| Street 2      | Optional, max 100 characters |
| City          | Required, max 50 characters |
| State         | Required, 2-letter code: 50 states, DC and territories (PR, GU, VI, AS, MP) |
| ZIP           | Required, exactly 5 digits |

- **State input:** a dropdown of 2-letter codes. Typing jumps to the matching entry.
- Validation runs in the API, which has the final say, and the same rules are mirrored in the form so errors show instantly.

### Input security (D-018)

All input is treated as untrusted. The API enforces these rules even if the form is bypassed (e.g. by calling the API directly).

**Allowed characters**
- **Names:** letters (including accented letters, e.g. José, Zoë), spaces, hyphens, apostrophes and periods. Anything else (e.g. `<`, `>`, `;`, `{`) is rejected.
- **Street and city:** letters, numbers, spaces and common address punctuation (`. , # - ' /`).
- **State:** must exactly match one of the allowed codes.
- **ZIP:** digits only.
- All text is trimmed, and control characters are rejected.

**Requests**
- Request bodies must match the expected shape exactly: unknown fields are rejected, and every field is type-checked.
- Request body size is capped.
- Query parameters are checked against allowlists: `sort` must be a known column, `order` must be `asc` or `desc`, `status` must be a valid status, and `searchMode` must be `name` or `address`.
- `page` must be a positive integer, and `pageSize` must be 25, 50 or 100.
- Search text is capped in length.

**SQL injection**
- All database queries go through Data Connect's predefined, parameterized operations, so user input is never concatenated into SQL.
- In search terms, the `%` and `_` characters are escaped so they're treated as literal text, not `ILIKE` wildcards.

**XSS (script injection)**
- React escapes all rendered text by default. The app never uses `dangerouslySetInnerHTML`.

## Features

### Patient operations (D-013)

- **Create:** add a new patient.
- **View:** browse the patient list and open a single patient's details, including their status history.
- **Edit:** update any field, including status. Each status change adds a `PatientStatusHistory` row.
- **Delete:** soft delete (sets `deletedAt`). Deleted patients are hidden from the app but kept in the database. Clicking Delete opens a confirm dialog ("Delete Jane Smith?"). After confirming, a toast says the patient was deleted.

### Viewing and editing a patient (D-016)

- Clicking a patient in the list opens a **side drawer** over the list with their details and status history.
- Editing happens in the same drawer.

### Patient table columns

In order:

| # | Column        | Shows | Sorts by |
| - | ------------- | ----- | -------- |
| 1 | Status        | Current status | `status` |
| 2 | Last name     | | `lastName` |
| 3 | First name    | | `firstName` |
| 4 | Middle name   | Blank if none | `middleName` |
| 5 | Date of birth | | `dateOfBirth` |
| 6 | Street        | Street 1 and Street 2 combined (e.g. "123 Main St, Apt 4") | `street1` |
| 7 | City          | | `city` |
| 8 | State         | 2-letter code | `state` |
| 9 | ZIP           | | `zip` |
| 10 | Date added   | When the patient was created | `createdAt` |

- Clicking a row opens the patient in the side drawer.
- Delete is only available inside the drawer, not from the table.

### Patient list tools (D-014)

- **Partial-match search** with a toggle next to the search bar:
  - **Names** (default): first, middle and last name.
  - **Address**: street, city, state, ZIP.
- **Filter by status.**
- **Sorting:** every column is tri-state sortable. Clicking a header cycles ascending → descending → default. The default order is newest-added first (`createdAt` descending).
- **Pagination.**
- All of the above run **server-side** (D-015): the API takes search, search mode, status, sort and page parameters, and Postgres returns one page.
  - To close the speed gap with client-side, debounce search input (about 300 ms after typing stops) and keep the current rows on screen while the next page loads.

- **Page size:** 25 rows by default, with an option to show 50 or 100.

## Seed data (D-028)

The app ships with 1,000 fictional patients so the site looks and behaves like a real practice. No real patient data is ever used.

### Generation

- A seed script uses `@faker-js/faker` with a **fixed random seed**, so every run produces the same 1,000 patients.
- Hand-picked edge cases are mixed in to guarantee every coverage requirement below is met, rather than leaving it to chance.
- Every generated patient is checked against the shared Zod schemas before it's sent.

### Coverage requirements

| Area | Must include |
| ---- | ------------ |
| First and last names | Short (1 character) and long (exactly 25 characters), plus everything in between |
| Middle names | Some patients with one (including a 25-character one), some without |
| Name characters | Accented letters (José, Zoë), hyphens (Smith-Jones), apostrophes (O'Brien) and periods (St. John, "J.") |
| Street 2 | Some patients with a second address line, some without |
| Street and city | Lengths up to the max (100 and 50 characters) |
| State | Every allowed code (50 states, DC, PR, GU, VI, AS, MP) at least once |
| ZIP | Includes ZIPs with leading zeros (e.g. `02134`) |
| Date of birth | Spread across the full allowed range, including the exact boundaries (01-Jan-1900 and today) |
| Status | Realistic skew: about 50% Active, 20% Onboarding, 15% Inquiry, 15% Churned |
| Status history | Some patients move through realistic progressions (Inquiry → Onboarding → Active → Churned), so their history has several rows |
| Soft-deleted | About 20 patients are deleted after creation, to show they're hidden from the table, count and donut |

### Loading

- The script loads everything **through the API**, like a real client: `POST` to create, `PATCH` to change status, `DELETE` to soft delete. This exercises real validation and history creation.
- It **throttles its requests** to stay under the rate limit (D-022), so seeding takes a few minutes.
- Because the API sets timestamps, every seeded patient's Date added and history dates fall within the few minutes the script ran.
- The script can target the **local emulator** or **production**.
- **Double-seed guard:** before seeding, the script checks `GET /patients/stats` and stops if the database already has patients.

## Testing (D-029)

Testing is thorough, with validation and security covered most heavily.

### Tools

| Purpose | Tool |
| ------- | ---- |
| Unit and integration test runner | Vitest |
| API requests in tests | Supertest, against the Express app with the Data Connect emulator |
| Component tests | React Testing Library |
| End-to-end tests | Playwright |
| Accessibility | `@axe-core/playwright` |
| Property-based tests | fast-check |

### Test layers

1. **Schema unit tests:** every rule in the shared Zod schemas, at every boundary:
   - Name lengths of 0, 1, 25 and 26 characters.
   - Date of birth of 31-Dec-1899 vs 01-Jan-1900, and today vs tomorrow.
   - ZIPs of 4, 5 and 6 digits, letters, and leading zeros.
   - Every allowed state code, plus invalid ones.
   - Every allowed and disallowed character in each field.
   - Unknown fields rejected and whitespace trimmed.
2. **API integration tests:** every endpoint and status code, including:
   - The error response shape and per-field errors.
   - Query-parameter allowlists, pagination and the page-size options.
   - Search in both modes, status filter, tri-state sorting and the default order.
   - Soft delete (404 afterwards, hidden from the list and stats).
   - Status history rows written on create and on status change, but not on other edits.
   - Rate limiting (429), body size limit (413).
3. **Component tests:**
   - Inline form errors, including errors returned by the API.
   - The state dropdown jumps to the match as you type.
   - The date input rejects out-of-range dates.
   - The "discard unsaved changes?" dialog.
   - The delete confirm dialog and toast.
   - Both empty states.
   - Tri-state sort cycling.
   - Table state read from and written to the URL.
   - Clicking a donut slice filters the table.
4. **End-to-end tests:** Playwright drives a real browser through each provider flow: add, search (both modes), filter, sort, page, edit (including a status change and its history), and delete.
   - **Full suite:** runs against the local Firebase emulators with a small, fresh seed on every run.
   - **Production smoke test:** after each deploy, a short, strictly read-only check of the live site: the page loads, the count and donut show, patients appear, and search and filter return results. It never creates, edits or deletes. It catches problems the emulators can't, such as the Hosting-to-API routing (D-019) or production settings.

### Security tests

- **Injection payload suite:** a shared list of hostile inputs, run against both the schemas and every API endpoint. It includes:
  - SQL injection, e.g. `' OR 1=1 --`
  - Script tags, e.g. `<script>`
  - Control characters
  - `%` and `_` search wildcards
  - Oversized strings
  - Unknown and extra fields
  - Wrong types
- **Property-based tests (fast-check):** thousands of generated inputs that check invariants, e.g. anything the schema accepts is saved and returned unchanged by the API, and no accepted value ever contains `<` or `>`.
- **Dependency audit:** `npm audit` runs in CI.

### Accessibility

- axe scans run inside the end-to-end tests, covering the main page, the open drawer, the form with errors showing, and the dialogs.

### Coverage

Coverage is enforced, and tests fail if it drops below:

| Area | Minimum |
| ---- | ------- |
| Shared schemas | 100% |
| API | 90% |
| Frontend | 70% |

### CI and deploys (D-030)

- **GitHub Actions** runs on every push and pull request: lint, typecheck, all test layers, coverage thresholds and `npm audit`.
- **Deploys go through CI:** a push to `main` deploys to Firebase only after every check passes. This needs a Firebase service account stored as a GitHub secret.

## Local development and deployment

### Repo layout (D-031)

One repo using **npm workspaces**:

```
web/           React + Vite frontend (workspace)
functions/     Express API on Cloud Functions (workspace)
shared/        Zod schemas and inferred types (workspace, imported by web/ and functions/)
dataconnect/   Data Connect schema and operations
scripts/       Seed script
e2e/           Playwright tests
docs/          Specs, plans, decisions and live docs
```

- Cloud Functions only uploads the `functions/` folder, so the API must be **bundled together with `shared/`** before deploying. The exact build setup goes in the implementation plan.

### Local development

- One command starts the Firebase emulators (Functions, Data Connect with local Postgres, Hosting) and the Vite dev server with hot reload.
- Vite proxies `/api` to the Functions emulator, the same way the Hosting rewrite (D-019) does in production.
- Local development never touches production.

### Environments (D-032)

- **Local:** the Firebase emulators.
- **Production:** the existing Firebase project. There is no staging environment; the production smoke test covers the deployed site.

### Deploys

- CI deploys on pushes to `main` after every check passes (D-030).
- Data Connect schema changes are deployed by CI in strict mode, which fails the deploy if a change would destroy data (e.g. dropping a column).
- **Region:** `us-central1` for both the Cloud Function and the Cloud SQL database, so API calls to the database stay in one region.

### Config and secrets

- **Local:** `.env` files are git-ignored. A committed `.env.example` lists every variable with no real values.
- **Production:** secrets live in Google Secret Manager, accessed with Firebase's `defineSecret`.
- **CI:** the Firebase service account and any other credentials are GitHub secrets.

### Tooling

- **Node 22 LTS,** pinned with `.nvmrc` and `engines` in `package.json`, so local, CI and production all match.
- **Code quality (D-033):** ESLint (typescript-eslint and React Hooks rules) and Prettier, both run in CI.

## Stack

| Layer    | Choice                                   | Decision     |
| -------- | ---------------------------------------- | ------------ |
| Platform | Firebase                                 | D-002        |
| Backend  | REST API on Cloud Functions for Firebase | D-003        |
| Database | Firebase Data Connect (Postgres on Cloud SQL) | D-007   |
| Hosting  | Firebase Hosting                         | D-002        |
| Frontend | React + Vite single-page app, Mantine UI | D-005, D-006 |
| Language | TypeScript (frontend and API)            | D-004        |
| Auth     | None in the first version; see `authentication.md` | D-034 |

## Architecture

```
Browser (React SPA served by Firebase Hosting)
        │  HTTP/JSON to /api/v1/...
        ▼
Firebase Hosting rewrite: /api/** → function (D-019)
        │
        ▼
REST API (Express on Cloud Functions, us-central1)
        │  validates with shared Zod schemas, rate-limits
        │  parameterized Data Connect operations
        ▼
Database (Data Connect / Postgres on Cloud SQL, us-central1)
```

- The frontend only ever calls the REST API. It never talks to the database directly.
- Only the API reads from and writes to the database.

## Database schema

### Tables

#### `Patient`

| Column       | Type          | Required | Notes |
| ------------ | ------------- | -------- | ----- |
| `id`         | UUID          | Yes      | Primary key, generated randomly (D-012). |
| `firstName`  | String        | Yes      |  |
| `middleName` | String        | No       |  |
| `lastName`   | String        | Yes      |  |
| `dateOfBirth`| Date          | Yes      | Calendar date with no time or time zone. |
| `status`     | PatientStatus | Yes      | Current status. See enum below. |
| `street1`    | String        | Yes      |  |
| `street2`    | String        | No       | Apt, suite, unit, etc. |
| `city`       | String        | Yes      |  |
| `state`      | String        | Yes      | 2-letter code: US state, DC or territory |
| `zip`        | String        | Yes      | Exactly 5 digits. Stored as text so leading zeros are kept. |
| `createdAt`  | Timestamp     | Yes      | Set when the row is created (D-012). |
| `updatedAt`  | Timestamp     | Yes      | Set on every update (D-012). |
| `deletedAt`  | Timestamp     | No       | Soft delete: if set, the patient is treated as deleted and hidden (D-012). |

#### `PatientStatusHistory`

One row per status change, including the initial status when a patient is created (D-011).

| Column       | Type          | Required | Notes |
| ------------ | ------------- | -------- | ----- |
| `id`         | UUID          | Yes      | Primary key. |
| `patientId`  | UUID          | Yes      | Foreign key → `Patient.id`. |
| `fromStatus` | PatientStatus | No       | Empty for the initial status on creation. |
| `toStatus`   | PatientStatus | Yes      | |
| `changedAt`  | Timestamp     | Yes      | |

### Enums

#### `PatientStatus`

`INQUIRY`, `ONBOARDING`, `ACTIVE`, `CHURNED`

### Relationships

```
Patient 1 ──── * PatientStatusHistory
```

### Rules

- The API writes a `PatientStatusHistory` row whenever a patient is created or their `status` changes. The patient update and the history insert happen together, so they can't drift apart.
- Normal queries exclude rows where `deletedAt` is set.
- `updatedAt` is set by the API on every update.

## API

### Infrastructure

- **Routing (D-019):** Firebase Hosting rewrites `/api/**` to the Cloud Function, so the frontend and API share one domain and no CORS setup is needed.
- **Framework (D-020):** Express, running inside a single Cloud Function.
- **Validation (D-021):** Zod schemas in a shared folder used by both the API and the frontend form. The same schemas generate the TypeScript types.
- **Rate limiting (D-022):** basic per-IP request limits as Express middleware.

### Endpoints

All routes are prefixed with `/api/v1`.

| Method   | Route                          | Purpose |
| -------- | ------------------------------ | ------- |
| `GET`    | `/patients`                    | List patients with search, filter, sort and pagination |
| `GET`    | `/patients/stats`              | Overview: total non-deleted patients and count per status |
| `GET`    | `/patients/:id`                | One patient |
| `GET`    | `/patients/:id/history`        | That patient's status history, newest first |
| `POST`   | `/patients`                    | Create a patient (also writes the initial status history row) |
| `PATCH`  | `/patients/:id`                | Update only the fields sent (writes a history row if status changed) |
| `DELETE` | `/patients/:id`                | Soft delete (sets `deletedAt`) |

Deleted patients return `404` from every route.

### List parameters (`GET /patients`)

| Param        | Values | Default |
| ------------ | ------ | ------- |
| `search`     | Text, length-capped | none |
| `searchMode` | `name` or `address` | `name` |
| `status`     | `INQUIRY`, `ONBOARDING`, `ACTIVE`, `CHURNED` | all |
| `sort`       | An allowlisted column | none (newest first) |
| `order`      | `asc` or `desc` | `asc` when `sort` is set |
| `page`       | Positive integer | `1` |
| `pageSize`   | `25`, `50` or `100` | `25` |

Pagination is offset-based (page numbers). The response includes the total so the table can show "page 3 of 40":

```json
{ "data": [ /* patients */ ], "total": 982, "page": 3, "pageSize": 25 }
```

### Errors

Every error uses one shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Invalid patient data", "fields": { "zip": "Must be 5 digits" } } }
```

`fields` is included only for validation errors, so the form can highlight the right inputs.

| Status | When |
| ------ | ---- |
| `400`  | Invalid input or query parameters |
| `404`  | Patient not found or deleted |
| `413`  | Request body too large |
| `429`  | Rate limit exceeded |
| `500`  | Unexpected server error (no internal details exposed) |

## Frontend

### Libraries

| Concern | Choice | Decision |
| ------- | ------ | -------- |
| Data fetching and caching | TanStack Query | D-023 |
| Patient table | mantine-react-table (built on TanStack Table) | D-024 |
| Table state | Stored in the URL query string | D-025 |
| Forms | `@mantine/form` with the shared Zod schemas (`mantine-form-zod-resolver`) | D-026 |
| Date input | `@mantine/dates` `DateInput` | |
| Status donut | `@mantine/charts` `DonutChart` | |
| Toasts | `@mantine/notifications` | |

### Data fetching

- TanStack Query handles every API call, caching, and loading and error states.
- When the page, sort or filter changes, the current rows stay on screen until the new page arrives (the "close the speed gap" note in the list tools section).
- After a create, edit or delete, the patient list and overview stats are refetched so everything stays in sync.

### Table state in the URL

- Search, search mode, status filter, sort, order, page and page size live in the URL query string, e.g. `?search=mit&status=ACTIVE&sort=lastName&order=asc&page=2`.
- Refreshing keeps the provider's place, links can be shared, and the browser's back and forward buttons work.
- Clicking a donut slice sets `status` in the URL.

### Toolbar

Above the table, left to right: search box with the Names/Address toggle, status filter, and the **Add patient** button.

### Side drawer

- **Add patient** opens the drawer with an empty form.
- Clicking a row opens the drawer with the patient's details and status history (loaded from `GET /patients/:id/history`), with Edit and Delete buttons.
- Edit switches the drawer to the form.
- Closing the drawer with unsaved changes asks "Discard unsaved changes?" first.

### Forms

- Built with `@mantine/form` using the shared Zod schemas, so errors appear on the field as the provider types or submits.
- Validation errors returned by the API (the `fields` object) are shown on the matching inputs.
- Date of birth uses a typeable `DateInput`: type the date or pick it from a calendar. Dates before Jan 1, 1900 and future dates can't be selected.
- State uses a searchable dropdown of 2-letter codes. Typing jumps to the matching entry.
- Status uses a dropdown of the four statuses.

### Display

- **Dates (D-027):** every date, including date of birth and date added, is shown as `DD-MMM-YYYY` (e.g. `14-Mar-1988`).
- **Status:** a colored badge, one color per status. The donut uses the same colors. The actual colors are decided with theming (`plans/UI-theming.md`).

### Loading, empty and error states

- **First load:** skeleton placeholders for the patient count, the donut and the table rows.
- **Paging, sorting or filtering:** the current rows stay visible under a subtle loading overlay.
- **No patients at all:** "No patients yet" with an **Add patient** button.
- **No matches for search or filters:** "No patients match" with a **Clear filters** button.
- **Success:** a toast, e.g. "Patient saved" or "Patient deleted".
- **Failure:** a toast with a Retry action where it makes sense, e.g. "Couldn't load patients". Field errors stay inline in the form.
