# Initial Site Spec

_Last updated: 2026-12-13_

Draft spec for the first version of the patient management app, built up as brainstorming settles each question. Sections marked **TBD** are still open.

## Goal

A web app where providers can enter and view patient information, using fictional data only.

## Page layout

The app is a single page, top to bottom:

1. **Title:** "Fakey" (a play on Finni) at the top of the page.
2. **Overview section**, two components side by side:
   - **Left: Patient Count.** The total number of non-deleted patients, in a large font.
   - **Right: Breakdown.** A donut chart showing how many patients are in each status. Clicking a slice filters the table to that status.
   - The overview always reflects all non-deleted patients. Table search and filters don't change it.
3. **Patient table:** the patient list with search, filter, sorting and pagination (see Features).

Theming (fonts, colors and other visual choices) is deferred until the functionality is in place. See `implemented/UI-theming.md`.

## Patient data

Each patient record tracks:

- First, middle and last name: first and last required, middle optional
- Date of birth
- Status: one of `Inquiry`, `Onboarding`, `Active`, `Churned`
- Address: structured US address with street 1, optional street 2, city, 2-letter state and ZIP

Status changes are logged in a history table (D-011), and changes to every other field in a field-change table (D-051). Patients are soft-deleted rather than erased.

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
- **Lengths** are counted in Unicode code points after trimming and normalization, so a letter outside the Basic Multilingual Plane counts once.
- **Empty optional fields:** for middle name and street 2, a missing value, `null`, an empty string and a whitespace-only string all mean "none" and are stored as `null`. On edit, sending `null` or `""` clears the field; leaving it out keeps it unchanged.
- **Date of birth** must be a real calendar date written `YYYY-MM-DD` (no timestamps, no other formats). "Today" is read at validation time:
  - **Form:** today in the provider's local time zone.
  - **API:** today in the latest time zone on Earth (UTC+14), so a provider's real local "today" is never rejected anywhere, e.g. in Guam or the Northern Mariana Islands (UTC+10), which are ahead of the API's UTC clock for part of each day. The API may therefore accept a date up to one day ahead of a mainland provider's local date.
- **Status and state** must match exactly after trimming: `active` and `ma` are rejected.

### Input security (D-018)

All input is treated as untrusted. The API enforces these rules even if the form is bypassed (e.g. by calling the API directly).

**Allowed characters**
- **Names:** letters (including accented letters, e.g. José, Zoë), spaces, hyphens, apostrophes and periods. Anything else (e.g. `<`, `>`, `;`, `{`) is rejected. A name must contain at least one letter, so `-` or `..` alone is rejected.
- **Street and city (and street 2):** letters, numbers, spaces and common address punctuation (`. , # - ' /`). The value must contain at least one letter or number.
- **State:** must exactly match one of the allowed codes.
- **ZIP:** digits only.
- All text is NFC-normalized (so "é" typed as one character or as "e" plus a combining accent is stored the same way), then trimmed, and control characters are rejected.
- "Letters" means any Unicode letter, optionally followed by combining accents. "Numbers", "spaces" and the punctuation are ASCII only: `0`–`9`, the plain space, and the straight apostrophe `'` and hyphen `-`. Curly apostrophes, dashes, non-breaking spaces and invisible characters are rejected.
- Surrounding whitespace (including tabs and newlines) is trimmed before the checks; a control character anywhere else is rejected.

**Requests**
- Request bodies must match the expected shape exactly: unknown fields are rejected, and every field is type-checked.
- Request body size is capped.
- Query parameters are checked against allowlists: `sort` must be a known column, `order` must be `asc` or `desc`, `status` must be a valid status, `searchMode` must be `name` or `address`, and `confirmDuplicate` may only be `true`. Unknown query parameters are rejected, and each parameter must appear once (a repeated parameter is rejected).
- `page` must be a positive integer, and `pageSize` must be 25, 50 or 100.
- Search text is capped in length.

**SQL injection**
- All database queries go through Data Connect's predefined, parameterized operations, so user input is never concatenated into SQL.
- In search terms, the `%` and `_` characters are escaped so they're treated as literal text, not `ILIKE` wildcards.

**XSS (script injection)**
- React escapes all rendered text by default. The app never uses `dangerouslySetInnerHTML`.

### Duplicate patients (D-038)

The API checks for duplicates whenever a patient is created or edited. It compares against non-deleted patients only.

- **Match key:** first name + last name + date of birth. Names are compared case-insensitively, ignoring surrounding whitespace. Middle name is **not** part of the key.
- **Same key and the same address → rejected.** The address comparison covers street 1, street 2, city, state and ZIP, case-insensitively and ignoring whitespace; an empty street 2 matches a missing one.
- **How values are compared:** NFC-normalized, case-folded (upper- then lowercased, so "Strauß" matches "STRAUSS"), trimmed, and with each run of whitespace collapsed to one space ("123  Main St" matches "123 Main St", but "123 MainSt" doesn't). Punctuation is not ignored ("Main St." and "Main St" differ). The `dedupeKey` is these normalized values as a JSON array, so no value can run into the next. This is treated as the same person entered twice. The record can't be saved, even if the middle name differs. The API returns `409` with code `DUPLICATE_PATIENT`.
- **Same key but a different address → warning, can override.** This could be a namesake. The API returns `409` with code `POSSIBLE_DUPLICATE` and the matching patients. The provider can confirm and resend with `?confirmDuplicate=true`, and then it's saved.
- **No match → saved normally.**
- Twins (same last name, date of birth and address, different first name) don't match the key, so they save with no warning.
- Edits run the same check, excluding the patient being edited, but only when the edit changes the first name, last name, date of birth or address (compared after normalization). An edit that changes none of them, e.g. only the status of a confirmed namesake, never warns again.
- **Finding candidates:** the API fetches the non-deleted patients with the same date of birth (an indexed query) and compares names and addresses with the shared normalization above.
- **Race-proof (D-039):** the API's check gives friendly responses, but the database has the final say. The `dedupeKey` column has a unique constraint, so if two identical creates or edits arrive at the same moment and both pass the API's check, Postgres rejects the second. The API turns that rejection into the same `409 DUPLICATE_PATIENT`.

### Concurrent edits (D-040)

- Every patient has a `version` number. `GET` responses include it, and every `PATCH` must send the `version` it started from.
- The update only applies if the stored version still matches, and the version then goes up by 1. Checking and updating happen in one database statement, so two saves can't both pass.
- If the version doesn't match, meaning someone else changed the patient first, the API returns `409 EDIT_CONFLICT` and nothing is saved. This also keeps status history's "from" status correct.

### Repeated submissions

- The Save button is disabled while a save is in progress, which prevents double-click duplicates.
- A network-level retry of a create could still reach the API twice. The second attempt is caught by the duplicate guard and returns `DUPLICATE_PATIENT`. (Assumption: this is rare enough at this scale not to need idempotency keys.)

## Features

### Patient operations (D-013)

- **Create:** add a new patient.
- **View:** browse the patient list and open a single patient's details, including their status history.
- **Edit:** update any field, including status. Each status change adds a `PatientStatusHistory` row, and each other changed field adds a `PatientFieldChange` row (D-051).
- **Delete:** soft delete (sets `deletedAt`). Deleted patients are hidden from the app but kept in the database. Clicking Delete opens a confirm dialog ("Delete Jane Smith?"). After confirming, a toast says the patient was deleted.

### Viewing and editing a patient (D-016)

- Clicking a patient in the list opens a **side drawer** over the list with their details and history.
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

### Patient list tools

- **Partial-match search** with a toggle next to the search bar:
  - **Names** (default): first, middle and last name.
  - **Address**: street 1, street 2, city, state, ZIP.
  - The search text is matched as a whole, case-insensitively, against each field; a patient matches if any one field contains it. So "Smi" finds Smith, but "Ann Smith" doesn't match across first and last name.
- **Filter by status.**
- **Sorting:** every column is tri-state sortable. Clicking a header cycles ascending → descending → default. The default order is newest-added first (`createdAt` descending).
- **Pagination.**
- All of the above run **server-side** (D-015): the API takes search, search mode, status, sort and page parameters, and Postgres returns one page.
  - To close the speed gap with client-side, debounce search input (about 300 ms after typing stops) and keep the current rows on screen while the next page loads.

- **Page size:** 25 rows by default, with an option to show 50 or 100.

## Seed data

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
| Namesakes | At least one pair with the same first name, last name and date of birth but different addresses (created with `?confirmDuplicate=true`) |
| Twins | At least one pair with the same last name, date of birth and address but different first names |

### Loading

- The script loads everything **through the API**, like a real client: `POST` to create, `PATCH` to change status, `DELETE` to soft delete. This exercises real validation and history creation.
- It **throttles its requests** to stay under the rate limit, so seeding takes a few minutes.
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
   - Status history rows written on create and on status change; field-change rows written for every other changed field; nothing written for a save that changes nothing.
   - Rate limiting (429), body size limit (413).
   - Duplicates (on both create and edit):
     - Same key and address is rejected with `DUPLICATE_PATIENT`, including when only the middle name or letter case differs.
     - Same key at a different address returns `POSSIBLE_DUPLICATE`, and saves with `?confirmDuplicate=true`.
     - `?confirmDuplicate=true` never overrides an exact duplicate.
     - Twins save without a warning.
     - Deleted patients aren't counted as matches.
     - Editing a patient doesn't match against itself.
     - Two identical creates sent at the same time: exactly one succeeds, and the other gets `DUPLICATE_PATIENT`.
     - Deleting a patient lets the same person be added again.
   - Concurrent edits:
     - A `PATCH` with a stale `version` returns `EDIT_CONFLICT` and changes nothing.
     - Two simultaneous `PATCH`es with the same `version`: exactly one succeeds.
     - `version` goes up by 1 on each successful update.
     - A `PATCH` missing `version` is rejected with `400`.
3. **Component tests** (the key behaviors only; there's no frontend coverage gate, D-049):
   - Inline form errors, including errors returned by the API.
   - The state dropdown jumps to the match as you type.
   - The date input rejects out-of-range dates.
   - The "discard unsaved changes?" dialog.
   - The delete confirm dialog and toast.
   - The possible-duplicate warning (Save anyway / Cancel) and the exact-duplicate error.
   - The edit-conflict message and Reload.
   - Save is disabled while saving.
   - Both empty states.
   - Tri-state sort cycling.
   - Table state read from and written to the URL.
   - Clicking a donut slice filters the table.
4. **End-to-end test:** one local Playwright happy-path test against the emulators with a small seed: add a patient, find them by search, edit their status, and delete them. It runs locally with `npm run test:e2e`, not in CI. There's no production smoke test; the final acceptance check is done by hand (D-049).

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
- **Dependency audit:** `npm audit` runs in CI on production dependencies and fails on high or critical advisories.

### Accessibility

- One axe scan runs inside the end-to-end test, covering the main page with the drawer open.

### Coverage

Coverage is enforced for the shared schemas and the API, and tests fail if it drops below:

| Area | Minimum |
| ---- | ------- |
| Shared schemas | 100% |
| API | 90% |
| Frontend | Not enforced (D-049) |

### CI and deploys (D-030)

- **GitHub Actions** runs on every push and pull request: lint, typecheck, unit, integration and component tests, coverage thresholds and `npm audit` (production dependencies).
- **Deploys are manual** (D-049): `npm run deploy` builds and runs `firebase deploy` from a developer machine. CI doesn't deploy.

## Local development and deployment

### Repo layout

One repo using **npm workspaces**:

```
web/           React + Vite frontend (workspace)
functions/     Express API on Cloud Functions (workspace)
shared/        Zod schemas and inferred types (workspace, imported by web/ and functions/)
dataconnect/   Data Connect schema and operations
scripts/       Seed script
e2e/           Playwright end-to-end test
docs/          Specs, plans, decisions and live docs
```

- Cloud Functions only uploads the `functions/` folder, so the API must be **bundled together with `shared/`** before deploying. The exact build setup goes in the implementation plan.

### Local development

- One command starts the Firebase emulators (Functions, Data Connect with local Postgres, Hosting) and the Vite dev server with hot reload.
- Vite proxies `/api` to the Functions emulator, the same way the Hosting rewrite does in production.
- Local development never touches production.

### Environments

- **Local:** the Firebase emulators.
- **Production:** the existing Firebase project. There is no staging environment.

### Deploys

- Deploys are run manually with `npm run deploy` (D-049).
- Data Connect schema changes are deployed in strict mode, which fails the deploy if a change would destroy data (e.g. dropping a column).
- **Region:** `us-central1` for both the Cloud Function and the Cloud SQL database, so API calls to the database stay in one region.

### Config and secrets

- **Local:** `.env` files are git-ignored. A committed `.env.example` lists every variable with no real values.
- **Production:** secrets live in Google Secret Manager, accessed with Firebase's `defineSecret`.
- **CI:** needs no Firebase credentials, since it doesn't deploy.

### Tooling

- **Node 22 LTS,** pinned with `.nvmrc` and `engines` in `package.json`, so local, CI and production all match.
- **Code quality:** ESLint (typescript-eslint and React Hooks rules) and Prettier, both run in CI.

## Stack

| Layer    | Choice                                   | Decision     |
| -------- | ---------------------------------------- | ------------ |
| Platform | Firebase                                 | D-002        |
| Backend  | REST API on Cloud Functions for Firebase | D-003        |
| Database | Firebase Data Connect (Postgres on Cloud SQL) | D-007   |
| Hosting  | Firebase Hosting                         | D-002        |
| Frontend | React + Vite single-page app, Mantine UI | D-005, D-006 |
| Language | TypeScript (frontend and API)            |              |
| Auth     | None in the first version; see `authentication.md` | D-034 |

## Architecture

```
Browser (React SPA served by Firebase Hosting)
        │  HTTP/JSON to /api/v1/...
        ▼
Firebase Hosting rewrite: /api/** → function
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
| `id`         | UUID          | Yes      | Primary key, generated randomly. |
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
| `createdAt`  | Timestamp     | Yes      | Set when the row is created. |
| `updatedAt`  | Timestamp     | Yes      | Set on every update. |
| `deletedAt`  | Timestamp     | No       | Soft delete: if set, the patient is treated as deleted and hidden. |
| `version`    | Int           | Yes      | Starts at 1 and goes up by 1 on every update. Used for optimistic locking (D-040). |
| `dedupeKey`  | String        | No       | **Unique.** Normalized first name + last name + date of birth + address (lowercased, trimmed), set by the API while the patient is active and cleared on soft delete. Postgres rejects exact duplicates even when two saves race (D-039). |

#### `PatientStatusHistory`

One row per status change, including the initial status when a patient is created (D-011).

| Column       | Type          | Required | Notes |
| ------------ | ------------- | -------- | ----- |
| `id`         | UUID          | Yes      | Primary key. |
| `patientId`  | UUID          | Yes      | Foreign key → `Patient.id`. |
| `fromStatus` | PatientStatus | No       | Empty for the initial status on creation. |
| `toStatus`   | PatientStatus | Yes      | |
| `changedAt`  | Timestamp     | Yes      | |

#### `PatientFieldChange`

One row per field, other than status, that an edit changed (D-051). Rows from one save share its `changedAt`.

| Column       | Type          | Required | Notes |
| ------------ | ------------- | -------- | ----- |
| `id`         | UUID          | Yes      | Primary key. |
| `patientId`  | UUID          | Yes      | Foreign key → `Patient.id`. |
| `field`      | String        | Yes      | The field name, e.g. `middleName`. |
| `fromValue`  | String        | No       | The old value as text. Empty if the field was empty. |
| `toValue`    | String        | No       | The new value as text. Empty if the field was cleared. |
| `changedAt`  | Timestamp     | Yes      | |

### Enums

#### `PatientStatus`

`INQUIRY`, `ONBOARDING`, `ACTIVE`, `CHURNED`

### Relationships

```
Patient 1 ──── * PatientStatusHistory
Patient 1 ──── * PatientFieldChange
```

### Rules

- The API writes a `PatientStatusHistory` row whenever a patient is created or their `status` changes, and a `PatientFieldChange` row for every other field an edit changes (D-051). The patient update and the history inserts happen together, so they can't drift apart.
- Normal queries exclude rows where `deletedAt` is set.
- `updatedAt` is set by the database on every update.
- `version` goes up by 1 on every update. An update only applies if the version it was based on still matches.
- `dedupeKey` is recomputed on every create and edit and cleared on soft delete. Because a unique column allows any number of NULLs, deleted patients never block re-adding the same person.

## API

### Infrastructure

- **Routing:** Firebase Hosting rewrites `/api/**` to the Cloud Function, so the frontend and API share one domain and no CORS setup is needed.
- **Framework:** Express, running inside a single Cloud Function.
- **Validation (D-021):** Zod schemas in a shared folder used by both the API and the frontend form. The same schemas generate the TypeScript types.
- **Rate limiting:** basic per-IP request limits as Express middleware.

### Endpoints

All routes are prefixed with `/api/v1`.

| Method   | Route                          | Purpose |
| -------- | ------------------------------ | ------- |
| `GET`    | `/patients`                    | List patients with search, filter, sort and pagination |
| `GET`    | `/patients/stats`              | Overview: total non-deleted patients and count per status |
| `GET`    | `/patients/:id`                | One patient |
| `GET`    | `/patients/:id/history`        | That patient's history, newest first: one entry per save, with its status change (if any) and every other field changed (old and new values) |
| `POST`   | `/patients`                    | Create a patient (also writes the initial status history row). Runs the duplicate check. |
| `PATCH`  | `/patients/:id`                | Update only the fields sent (writes a status history row if status changed, and a field-change row per other changed field). Runs the duplicate check. |
| `DELETE` | `/patients/:id`                | Soft delete (sets `deletedAt`) |

Deleted patients return `404` from every route. A malformed patient ID (not a UUID) returns `400` with a field error on `id`.

Responses: `GET /patients/:id`, `POST` (`201`, with a `Location` header) and `PATCH` (`200`) return the patient. `GET /patients/:id/history` returns `{ "data": [ /* entries */ ] }`, where each entry is one save: `{ changedAt, status: { from, to } | null, changes: [{ field, from, to }] }` (D-051). `DELETE` returns `204` with no body. `409` duplicate errors include the matching patients in `matches`, except when the database's unique `dedupeKey` caught a race.

`POST` and `PATCH` accept an optional `?confirmDuplicate=true` query parameter, which overrides a `POSSIBLE_DUPLICATE` warning (but never a `DUPLICATE_PATIENT` rejection).

### List parameters (`GET /patients`)

| Param        | Values | Default |
| ------------ | ------ | ------- |
| `search`     | Text, max 100 characters. Trimmed; empty or whitespace-only means no search. Any character except control characters is allowed, as literal text. | none |
| `searchMode` | `name` or `address` | `name` |
| `status`     | `INQUIRY`, `ONBOARDING`, `ACTIVE`, `CHURNED` | all |
| `sort`       | An allowlisted column | none (newest first) |
| `order`      | `asc` or `desc`. Only allowed together with `sort`; on its own it's rejected, since the default order has no direction to set. | `asc` when `sort` is set |
| `page`       | Positive integer, written plainly (no sign, decimals, exponent or leading zeros) | `1` |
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

`fields` is included only for validation errors, so the form can highlight the right inputs. Exception: Cloud Functions parses JSON before the API runs, so a body that isn't valid JSON gets the platform's own `400` response.

| Status | When |
| ------ | ---- |
| `400`  | Invalid input or query parameters |
| `404`  | Patient not found or deleted |
| `409`  | `DUPLICATE_PATIENT`: identical patient already exists (can't override). `POSSIBLE_DUPLICATE`: same name and DOB at a different address; the response lists the matches (override with `?confirmDuplicate=true`). |
| `409`  | `EDIT_CONFLICT`: the patient was changed by someone else since this edit started (stale `version`). |
| `413`  | Request body too large |
| `429`  | Rate limit exceeded |
| `500`  | Unexpected server error (no internal details exposed) |

## Frontend

### Libraries

| Concern | Choice | Decision |
| ------- | ------ | -------- |
| Data fetching and caching | TanStack Query | |
| Patient table | mantine-datatable | |
| Table state | Stored in the URL query string | |
| Forms | `@mantine/form` with the shared Zod schemas (`mantine-form-zod-resolver`) | |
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

Above the table, left to right: status filter, search box with the Names/Address toggle, and the **Add patient** button.

### Side drawer

- **Add patient** opens the drawer with an empty form.
- Clicking a row opens the drawer with the patient's details and history (loaded from `GET /patients/:id/history`), with Edit and Delete buttons.
- Edit switches the drawer to the form.
- Closing the drawer with unsaved changes asks "Discard unsaved changes?" first.
- **Possible duplicate:** if a save returns `POSSIBLE_DUPLICATE`, the drawer shows "A patient with this name and date of birth already exists at a different address", lists the matches (name, DOB, address), and offers **Save anyway** and **Cancel**.
- **Exact duplicate:** if a save returns `DUPLICATE_PATIENT`, the drawer shows "This patient already exists" with the matching record, and doesn't save.
- **Edit conflict:** if a save returns `EDIT_CONFLICT`, the drawer shows "This patient was changed by someone else" with a **Reload** button that loads the latest version. The provider's unsaved edits are discarded only after they choose to reload.
- **Save button:** disabled, with a loading indicator, while a save is in progress.

### Forms

- Built with `@mantine/form` using the shared Zod schemas, so errors appear on the field as the provider types or submits.
- Validation errors returned by the API (the `fields` object) are shown on the matching inputs.
- Date of birth uses a typeable `DateInput`: type the date or pick it from a calendar. Dates before Jan 1, 1900 and future dates can't be selected.
- State uses a searchable dropdown of 2-letter codes. Typing jumps to the matching entry.
- Status uses a dropdown of the four statuses.

### Display

- **Dates:** every date, including date of birth and date added, is shown as `DD-MMM-YYYY` (e.g. `14-Mar-1988`).
- **Status:** a colored badge, one color per status. The donut uses the same colors. The actual colors are decided with theming (`implemented/UI-theming.md`).

### Loading, empty and error states

- **First load:** skeleton placeholders for the patient count, the donut and the table rows.
- **Paging, sorting or filtering:** the current rows stay visible under a subtle loading overlay.
- **No patients at all:** "No patients yet" with an **Add patient** button.
- **No matches for search or filters:** "No patients match" with a **Clear filters** button.
- **Success:** a toast, e.g. "Patient saved" or "Patient deleted".
- **Failure:** a toast with a Retry action where it makes sense, e.g. "Couldn't load patients". Field errors stay inline in the form.
