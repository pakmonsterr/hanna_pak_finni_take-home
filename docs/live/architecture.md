# Architecture

_Last updated: 2026-12-12_

How the system is built and run. Only what exists in the repo today is described here; later phases add the REST API and frontend.

## Repo layout

An npm workspaces monorepo (D-031):

| Folder       | Package            | Contents today |
| ------------ | ------------------ | -------------- |
| `shared/`    | `@fakey/shared`    | Zod schemas, constants, types and helpers shared by the API and the web app (see below). |
| `functions/` | `@fakey/functions` | The API's database layer (`src/db/`) and its tests. The Express API arrives in Part 2b. |
| `dataconnect/` | (not a workspace) | The Data Connect schema and operations (see `docs/live/database.md`). |
| `web/`       | `@fakey/web`       | A test proving it can import `@fakey/shared`. The React app arrives in Phase 4. |

## Shared package (`shared/`)

The single source of truth for validation (D-021). Everything is exported from `@fakey/shared`:

| File | Contents |
| ---- | -------- |
| `src/constants.ts` | Statuses, the 56 state codes, field length limits, page sizes, sortable columns, sort orders, search modes, the search length cap and the earliest date of birth. |
| `src/text.ts` | Text normalization (NFC, then trim) and the character rules for names, addresses and search. |
| `src/fields.ts` | Zod field builders: required text, optional text (empty becomes `null`) and allowlisted values. |
| `src/dates.ts` | "Today" functions: `todayInLocalZone` (the form) and `todayInLatestZone` (UTC+14, the API). |
| `src/patient.ts` | `createPatientSchemas(today)`, which builds `PatientCreateSchema` and `PatientUpdateSchema` (partial, at least one field, required `version`). The default exports use `todayInLatestZone`. Also `MutationQuerySchema` (`confirmDuplicate=true` only). |
| `src/list-query.ts` | `ListQuerySchema` for `GET /patients`: allowlists, defaults, strict query shape. |
| `src/dedupe.ts` | `normalizeForMatch`, `matchKey`, `addressKey`, `dedupeKey` and `checkDuplicates` (exact vs possible duplicates). |
| `src/errors.ts` | Error codes, `apiError` and `validationError` (Zod error → the spec's `{ error: { code, message, fields } }` shape). |
| `src/responses.ts` | Response types: `Patient`, `PatientListResponse`, `PatientStats`, `StatusHistoryEntry`. |
| `test/payloads.ts` | The shared injection payload list, also exported as `@fakey/shared/test/payloads` for the API tests. |

- **No build step (D-042):** `package.json` `exports` point at the TypeScript source (`./src/index.ts` and `./test/payloads.ts`). `web/` and `functions/` depend on `@fakey/shared` through npm workspaces and compile it with their own tooling. Imports inside `shared/` are extensionless, which TypeScript's `Bundler` resolution, Vite and esbuild all support.
- **Zod 4** (4.6.7). The web form will use `zod4Resolver` from `mantine-form-zod-resolver` (Phase 5).
- **Tests** live in `shared/test/`: boundary tests for every rule, the injection payload suite, and fast-check property tests. `npm test` in `shared/` runs with coverage, and the Vitest config enforces 100% statements, branches, functions and lines on `shared/src`.

## Database layer (`functions/src/db/`)

The API reaches Postgres only through Data Connect's predefined operations (`dataconnect/connector/`), run by name through the Admin SDK (`firebase-admin` 14.6.0, `executeQuery` / `executeMutation` on connector `api`). Schema, operations and the workarounds they need are in `docs/live/database.md`.

| File | Contents |
| ---- | -------- |
| `client.ts` | The Data Connect client (service `fakey`, `us-central1`, connector `api`) and `runQuery` / `runMutation`. The Admin SDK uses the emulator when `DATA_CONNECT_EMULATOR_HOST` is set. |
| `patients.ts` | One typed function per operation: `listPatients` (page + total), `getStats`, `getPatient`, `findPatientsByDateOfBirth`, `getStatusHistory`, `createPatient`, `updatePatient` (picks the history-writing mutation when the status changes) and `softDeletePatient`. Rows come back as shared's `Patient` and `StatusHistoryEntry` types. |
| `search.ts` | Escapes `\`, `%` and `_` in search text and builds the `ILIKE` contains pattern. |
| `ids.ts` | Formats Data Connect's hex UUIDs as dashed lowercase UUIDs; checks dashed UUIDs. |
| `errors.ts` | `DuplicateKeyError` (unique `dedupeKey` clash) and `EditConflictError` (failed version check), recognized from Data Connect's error messages. |

**Tests:** `functions/test/db/` runs every operation against the Data Connect emulator (one shared database, reset before each test, files run one at a time); `functions/test/unit/` covers the helpers. `npm test -w functions` runs them inside `firebase emulators:exec --only dataconnect --project demo-fakey`. Test cleanup uses an ad hoc admin `deleteMany` and refuses to run unless `DATA_CONNECT_EMULATOR_HOST` is set.

## Tooling

- **Node 22**, pinned in `.nvmrc` and in every `package.json` `engines` field.
- **TypeScript 6.0.3**, strict. `tsconfig.base.json` holds the shared compiler options, and each workspace extends it. Type checking is `tsc --noEmit`; nothing is compiled yet.
- **ESLint** (flat config in `eslint.config.js`): `@eslint/js` recommended, typescript-eslint `recommendedTypeChecked`, and React Hooks rules for `web/`.
- **Prettier** (`.prettierrc.json`). `docs/` is excluded so hand-written docs keep their formatting.
- **Vitest** in each workspace (`vitest.config.ts`), run for all workspaces by `npm test` at the root. `shared/` runs with V8 coverage (`@vitest/coverage-v8`) and a 100% threshold.
- **fast-check** for property-based tests in `shared/`.
- **Firebase CLI** (`firebase-tools`) is a pinned root dev dependency, run with `npx firebase`. `.firebaserc` points at the `finni-take-home` project. `firebase.json` configures Data Connect (`source: dataconnect`) and the Data Connect emulator (port 9399, UI off, single-project mode).

## CI

`.github/workflows/ci.yml` runs on every push and pull request: `npm ci`, lint, typecheck, test and `npm audit --omit=dev --audit-level=high` (D-041). The `functions/` tests start the Data Connect emulator themselves (`firebase emulators:exec`); it downloads its binary on first use and needs no Java. There's no deploy job yet; it's added in Phase 3.
