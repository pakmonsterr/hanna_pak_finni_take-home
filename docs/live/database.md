# Database

_Last updated: 2026-12-13_

Source of truth for the database schema. The database is Firebase Data Connect, which is Postgres on Cloud SQL (D-007). Only the Cloud Functions API reads and writes it (D-003).

The schema is defined in `dataconnect/schema/schema.gql` and the operations in `dataconnect/connector/`. Data Connect names SQL tables and columns in snake_case (e.g. table `patient_status_history`, column `patient_id`).

## Service

| Setting | Value | Where |
| ------- | ----- | ----- |
| Service ID | `fakey` | `dataconnect/dataconnect.yaml` |
| Location | `us-central1` | `dataconnect/dataconnect.yaml` |
| Cloud SQL instance / database | `fakey-fdc` / `fdcdb` | `dataconnect/dataconnect.yaml` |
| Schema validation | `STRICT` | `dataconnect/dataconnect.yaml` |
| Connector | `api` | `dataconnect/connector/connector.yaml` |

## Tables

### `Patient`

| Column       | Type          | Required | Notes |
| ------------ | ------------- | -------- | ----- |
| `id`         | UUID          | Yes      | Primary key, generated randomly in the database (`uuidV4()`). |
| `firstName`  | String        | Yes      |  |
| `middleName` | String        | No       |  |
| `lastName`   | String        | Yes      |  |
| `dateOfBirth`| Date          | Yes      | Calendar date (Postgres `date`) with no time or time zone. **Indexed**, for the duplicate check. |
| `status`     | PatientStatus | Yes      | Current status. See enum below. |
| `street1`    | String        | Yes      |  |
| `street2`    | String        | No       | Apt, suite, unit, etc. |
| `city`       | String        | Yes      |  |
| `state`      | String        | Yes      | 2-letter code: US state, DC or territory |
| `zip`        | String        | Yes      | Exactly 5 digits. Stored as text so leading zeros are kept. |
| `createdAt`  | Timestamp     | Yes      | Set by the database when the row is created (`request.time`). **Indexed**, for the default order. |
| `updatedAt`  | Timestamp     | Yes      | Set by the database on create and on every update and soft delete (`request.time`). |
| `deletedAt`  | Timestamp     | No       | Soft delete: if set, the patient is treated as deleted and hidden. |
| `version`    | Int           | Yes      | Starts at 1 and goes up by 1 on every update and on soft delete. Used for optimistic locking (D-040). |
| `dedupeKey`  | String        | No       | **Unique** (constraint `patient_dedupeKey_uidx`). Shared's `dedupeKey()`: first name, last name, date of birth and address, normalized, as a JSON array. Set by the API on every create and edit, cleared on soft delete. Postgres rejects exact duplicates even when two saves race (D-039). |

Timestamps are `timestamptz` and come back as ISO 8601 strings in UTC with microseconds (e.g. `2026-12-12T21:17:47.477841Z`).

### `PatientStatusHistory`

One row per status change, including the initial status when a patient is created (D-011).

| Column       | Type          | Required | Notes |
| ------------ | ------------- | -------- | ----- |
| `id`         | UUID          | Yes      | Primary key, generated in the database. |
| `patientId`  | UUID          | Yes      | Foreign key → `Patient.id` (declared as `patient: Patient!`). |
| `fromStatus` | PatientStatus | No       | Empty for the initial status on creation. |
| `toStatus`   | PatientStatus | Yes      | |
| `changedAt`  | Timestamp     | Yes      | Set by the database (`request.time`). |

### `PatientFieldChange`

One row per field, other than status, that an edit changed (D-051). Creating a patient writes none. Every row from one save shares that save's `changedAt` with its status history row (if any) and the patient's new `updatedAt`, because they're all set from the same `request.time`.

| Column       | Type          | Required | Notes |
| ------------ | ------------- | -------- | ----- |
| `id`         | UUID          | Yes      | Primary key, generated in the database. |
| `patientId`  | UUID          | Yes      | Foreign key → `Patient.id` (declared as `patient: Patient!`). |
| `field`      | String        | Yes      | The `Patient` field name, one of shared's `HISTORY_FIELDS`: `firstName`, `middleName`, `lastName`, `dateOfBirth`, `street1`, `street2`, `city`, `state`, `zip`. |
| `fromValue`  | String        | No       | The value before the edit, as text (`YYYY-MM-DD` for a date of birth). Empty if the optional field was empty. |
| `toValue`    | String        | No       | The value after the edit, as text. Empty if the optional field was cleared. |
| `changedAt`  | Timestamp     | Yes      | Set by the database (`request.time`). |

## Enums

### `PatientStatus`

`INQUIRY`, `ONBOARDING`, `ACTIVE`, `CHURNED`

Postgres orders enum values by declaration, so sorting by status goes `INQUIRY`, `ONBOARDING`, `ACTIVE`, `CHURNED` (ascending), not alphabetically.

## Relationships

```
Patient 1 ──── * PatientStatusHistory
Patient 1 ──── * PatientFieldChange
```

## Operations

All operations are `@auth(level: NO_ACCESS)`: no client SDK can call them, only the Admin SDK in the API, which runs them by name with variables. No value is ever concatenated into a query.

| Operation | Kind | What it does |
| --------- | ---- | ------------ |
| `ListPatients` | Query | One page of non-deleted patients: status filter, search (name or address mode), sort, `limit` and `offset`. |
| `CountPatients` | Query | The number of non-deleted patients for the same filters (`_count`). |
| `PatientStats` | Query | Non-deleted patients grouped by status, with `_count` per group. |
| `GetPatient` | Query | One non-deleted patient by ID. |
| `FindPatientsByDateOfBirth` | Query | Non-deleted patients born on a given date: the duplicate check's candidates. |
| `GetPatientHistory` | Query | A patient's status history rows and field-change rows, each newest first (`changedAt DESC`, then `id`). The API merges them into one entry per save. |
| `CreatePatient` | Mutation, `@transaction` | Inserts the patient (with `dedupeKey`) and its initial history row together. |
| `UpdatePatient` | Mutation, `@transaction` | Replaces every editable field and `dedupeKey`, bumps `version` and `updatedAt`, but only where `id` and `version` match and the patient isn't deleted. `@check(expr: "this == 1")` aborts with `EDIT_CONFLICT` when no row matched. Then inserts the `$changes` list (`PatientFieldChange_Data`, may be empty) with `patientFieldChange_insertMany`. `$changes` carries `@allow(fields: "patientId field fromValue toValue", maxCount: 9)`, which deploys require on every `_Data` variable. |
| `UpdatePatientWithStatusChange` | Mutation, `@transaction` | The same update and field changes plus a status history row (`fromStatus` → `status`), in one transaction. |
| `SoftDeletePatient` | Mutation | Sets `deletedAt` and `updatedAt`, clears `dedupeKey`, bumps `version`. Returns the number of rows changed (0 if missing or already deleted). |

How the operations work around what Data Connect supports (verified in the Part 2a spike):

- **Filters:** a predefined operation can't take a filter object, so the list operations declare every filter as an optional variable. An **omitted** variable is ignored. A `like` pattern sent as `null` is an error, so the API leaves unused filters out entirely.
- **Search:** `pattern: { like, ignoreCase: true }` (Postgres `ILIKE`), with the search text matched as a whole against each field and OR-ed across the fields: first, middle and last name in name mode; street 1, street 2, city, state and ZIP in address mode. Data Connect doesn't escape patterns (and `contains` is case-sensitive and treats `%` and `_` as wildcards), so the API escapes `\`, `%` and `_` with a backslash and wraps the text in `%…%`.
- **Sorting:** `orderBy` can't be a variable, so `ListPatients` has a nullable direction variable per sortable column (`byLastName`, …) and the API sets at most one; null entries are skipped. The default order, `createdAt DESC` then `id DESC`, always follows as the tiebreak. Empty values (`middleName`) sort last ascending and first descending (Postgres default).
- **Collation:** text sorts by the database's default collation. The emulator's PGlite sorts byte-wise (uppercase before lowercase, accented letters after `z`). Production Cloud SQL sorts linguistically (checked after seeding): punctuation is ignored (`O'Brien` sits among the `Ob…` names, `St. John` after `Sti…`) and accented letters sort with their base letter (`García` under G). Tests that depend on text order must not assume either.
- **IDs:** Data Connect returns UUIDs as 32 hex digits without dashes and accepts any standard form. The API formats them as lowercase dashed UUIDs.

## Rules

- The API writes a `PatientStatusHistory` row whenever a patient is created or their `status` changes, and a `PatientFieldChange` row for every other field an edit changes (D-051). A save that changes nothing writes no history. The patient write and the history inserts are one transaction (`@transaction`), so they can't drift apart.
- Normal queries exclude rows where `deletedAt` is set.
- `updatedAt` is set by the database (`request.time`) on every update.
- `version` goes up by 1 on every update. An update only applies if the version it was based on still matches; the check and the update are one `UPDATE … WHERE id = $id AND version = $version` statement.
- `dedupeKey` is recomputed on every create and edit and cleared on soft delete. Because a unique column allows any number of NULLs, deleted patients never block re-adding the same person.

## Errors the API relies on

Data Connect reports these as `data-connect/query-error`, recognized by message (`functions/src/db/errors.ts`):

| Cause | Message (emulator) | API error |
| ----- | ------------------ | --------- |
| `dedupeKey` unique violation | `violates SQL unique constraint: patient_dedupeKey_uidx (aborted)` | `DuplicateKeyError` → `409 DUPLICATE_PATIENT` |
| Version check failed | `EDIT_CONFLICT (aborted)` … `(rolled back)` | `EditConflictError` → `409 EDIT_CONFLICT` |

## Local emulator

The Data Connect emulator runs an embedded PGlite (PostgreSQL 17) on port 9399, configured in `firebase.json`. Data is in memory and lost when it stops. `npm run emulators -w functions` starts it; `npm test -w functions` wraps the tests in `firebase emulators:exec`. Both use the project ID `demo-fakey`: Firebase treats `demo-` projects as emulator-only, so local runs can't reach production.
