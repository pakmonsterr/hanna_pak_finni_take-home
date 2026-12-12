# Database

_Last updated: 2026-12-12_

Source of truth for the database schema. The database is Firebase Data Connect, which is Postgres on Cloud SQL (D-007). Only the Cloud Functions API reads and writes it (D-003).

## Tables

### `Patient`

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

### `PatientStatusHistory`

One row per status change, including the initial status when a patient is created (D-011).

| Column       | Type          | Required | Notes |
| ------------ | ------------- | -------- | ----- |
| `id`         | UUID          | Yes      | Primary key. |
| `patientId`  | UUID          | Yes      | Foreign key → `Patient.id`. |
| `fromStatus` | PatientStatus | No       | Empty for the initial status on creation. |
| `toStatus`   | PatientStatus | Yes      | |
| `changedAt`  | Timestamp     | Yes      | |

## Enums

### `PatientStatus`

`INQUIRY`, `ONBOARDING`, `ACTIVE`, `CHURNED`

## Relationships

```
Patient 1 ──── * PatientStatusHistory
```

## Rules

- The API writes a `PatientStatusHistory` row whenever a patient is created or their `status` changes. The patient update and the history insert happen together, so they can't drift apart.
- Normal queries exclude rows where `deletedAt` is set.
- `updatedAt` is set by the API on every update.
