# Architecture

_Last updated: 2026-12-13_

How the system is built and run. Only what exists in the repo today is described here.

## Repo layout

An npm workspaces monorepo:

| Folder       | Package            | Contents today |
| ------------ | ------------------ | -------------- |
| `shared/`    | `@fakey/shared`    | Zod schemas, constants, types and helpers shared by the API and the web app (see below). |
| `functions/` | `@fakey/functions` | The Express REST API on Cloud Functions, its database layer and tests (see below). |
| `dataconnect/` | (not a workspace) | The Data Connect schema and operations (see `docs/live/database.md`). |
| `web/`       | `@fakey/web`       | The React single-page app (see below). |
| `scripts/`   | `@fakey/scripts`   | The seed script (see below). |
| `e2e/`       | (not a workspace)  | The Playwright end-to-end test and its config (see Testing). |

## Web app (`web/`)

React 19 + Vite 8 + TypeScript, with Mantine 9 (with Fakey's theme in `src/theme.ts` and `src/theme.css`; rules in `docs/live/design-standards.md`), Fontsource variable fonts (Bricolage Grotesque and Figtree, self-hosted), mantine-datatable for the table, `@mantine/charts` for the donut, `@mantine/form` + `mantine-form-zod-resolver` (`zod4Resolver`) and `@mantine/dates` (`DateInput`, with dayjs) for the patient form, `@mantine/notifications` for toasts and TanStack Query 5 for every API call. Behavior is in `docs/live/site-behavior.md`.

| File | Contents |
| ---- | -------- |
| `index.html`, `src/main.tsx` | Entry point; imports the Mantine, charts, dates, notifications and mantine-datatable CSS, the two Fontsource fonts and `theme.css`. |
| `src/providers.tsx` | `MantineProvider` (with `theme.ts`), `Notifications` and `QueryClientProvider` (queries retry once, no refetch on focus). |
| `src/theme.ts` | The Mantine theme: the `COLORS` tokens, fonts, type scale, the custom `ink` primary color (shade 8 filled), 8px radius, reduced motion, component defaults (badge, card, drawer, date input, warning alert, toast close label) and the CSS variables resolver (page, text, secondary text, border, error and focus colors). |
| `src/theme.css` | Global rules the theme object can't express: the page background, the focus ring color and input borders. |
| `src/StatusBadge.tsx` | The status badge (table and drawer): the status's soft fill with its dark text. |
| `src/App.tsx` | The page, inside a `<main>` landmark: title, overview, table and the patient drawer. |
| `src/api/client.ts` | Typed `fetch` client for `/api/v1` using shared's types: list, stats, get, history, create, update and delete (create and update take `confirmDuplicate`). Any failure throws `ApiRequestError` with the HTTP status (0 for network errors) and the API's error body (`null` if the response wasn't in the API's shape, e.g. the platform's HTML 400). |
| `src/api/queries.ts` | `usePatientList` (keeps the previous page as placeholder data), `usePatientStats`, `usePatient` and `usePatientHistory`. Keys start with `['patients']`, so one invalidation after a write refetches everything; a delete removes that patient's detail and history queries instead of refetching them. |
| `src/state/url-state.ts` | `useListQuery`: table state in the URL query string, parsed with shared's `ListQuerySchema`. Invalid or unknown parameters are dropped one by one; defaults are left out of the URL. No router: `useSyncExternalStore` over `location.search` and `popstate`. |
| `src/utils/format-date.ts` | `DD-MMM-YYYY`. Calendar dates are read from their text (never shifted by time zone); timestamps use the viewer's local date. |
| `src/utils/use-error-toast.tsx` | A persistent error toast with Retry while a query fails. |
| `src/status.ts` | Status labels and `STATUS_COLORS` (fill, text and slice per status), shared by the donut and badges. |
| `src/overview/Overview.tsx` | Patient Count and the donut with a clickable legend. |
| `src/utils/parse-date.ts` | Parses typed dates of birth (`DD-MMM-YYYY` or `YYYY-MM-DD`) into `YYYY-MM-DD`, rejecting impossible dates. |
| `src/drawer/` | `PatientDrawer` (modes, discard and delete dialogs), `PatientDetails` (view + history: one entry per save, with field changes shown as old → new), `PatientForm` (create/edit, duplicate and conflict handling), `form-values.ts` (form ↔ API bodies; PATCH sends only changed fields + `version`). |
| `src/table/` | `PatientTable` (toolbar + mantine-datatable), `columns.tsx` (the ten columns), `sort.ts` (`nextSort`, the tri-state cycle). |

**Local:** `npm run dev` (root) runs the emulators (`npm run emulators -w functions`) and Vite together with `concurrently`. Vite serves http://localhost:5173 and proxies `/api` to the Functions emulator (`/demo-fakey/us-central1/api` + the path), so the app calls the same `/api/v1/...` paths as behind Hosting. The emulator starts empty; seed it with `npm run seed -- --small` or `npm run seed`.

**Tests:** Vitest with jsdom and Testing Library (`web/test/setup.ts` stubs `matchMedia`, `ResizeObserver` and `scrollTo`, and the config sets `TZ=America/Los_Angeles` so date tests catch time-zone shifts). They cover the API client, URL state, date formatting and parsing, the overview, the table and the drawer. There's no coverage gate for `web/` (D-049).

**Table library:** the spec first named mantine-react-table, but its stable release needs Mantine 6 and its v2 is an unmaintained beta needing Mantine 7, so neither works with Mantine 9. mantine-datatable (9.9.2, which peers on Mantine `>=9` and React `>=19`) is used instead. It handles server-side sorting, pagination and row clicks through controlled props.

**Build:** `npm run build -w web` (`vite build`) writes `web/dist/`, which Hosting serves. One JS bundle (about 1.2 MB, 350 kB gzipped); Vite warns about its size, and code splitting hasn't been needed.

**End-to-end test (`e2e/`, D-049):** `npm run test:e2e` runs `e2e/playwright.config.ts` with Playwright 1.66.0 (Chromium) and `@axe-core/playwright` 4.14.1. Its `webServer` runs `npm run dev` (or reuses a running one) and waits for `/api/v1/patients/stats` through Vite's proxy; `global-setup.ts` seeds `--small` when the database is empty. `patient-flow.spec.ts` adds a uniquely named patient, finds them by search, changes their status, deletes them, and runs one axe scan (all rules) with the drawer open after animations and toasts settle. Local only; CI doesn't run it.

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
| `src/responses.ts` | Response types: `Patient`, `PatientListResponse`, `PatientStats`, `FieldChange`, `PatientHistoryEntry`, `PatientHistoryResponse`. `constants.ts` also has `HISTORY_FIELDS`, the fields whose edits are logged (D-051). |
| `test/payloads.ts` | The shared injection payload list, also exported as `@fakey/shared/test/payloads` for the API tests. |

- **No build step:** `package.json` `exports` point at the TypeScript source (`./src/index.ts` and `./test/payloads.ts`). `web/` and `functions/` depend on `@fakey/shared` through npm workspaces and compile it with their own tooling. Imports inside `shared/` are extensionless, which TypeScript's `Bundler` resolution, Vite and esbuild all support.
- **Zod 4** (4.6.7). The web form will use `zod4Resolver` from `mantine-form-zod-resolver` (Phase 5).
- **Tests** live in `shared/test/`: boundary tests for every rule, the injection payload suite, and fast-check property tests. `npm test` in `shared/` runs with coverage, and the Vitest config enforces 100% statements, branches, functions and lines on `shared/src`.

## Request flow

```
Browser ──/api/v1/...──▶ Firebase Hosting (rewrite /api/** → function api)
                               │
                               ▼
               Cloud Function `api` (2nd gen, us-central1)
               Express: rate limit → body limit → JSON → /api/v1 router → errors
                               │  predefined operations, by name, with variables
                               ▼
               Data Connect service `fakey` → Postgres (Cloud SQL)
```

## REST API (`functions/src/`)

One Express app inside one 2nd-gen HTTPS function, `api`, in `us-central1` (D-003). Hosting passes the full path through, so the routes include the `/api/v1` prefix.

| File | Contents |
| ---- | -------- |
| `index.ts` | `export const api = onRequest({ region: 'us-central1' }, createApp())` (`firebase-functions/v2/https`). |
| `app.ts` | `createApp(options)`: the app factory Supertest uses. Middleware in order: `trust proxy` (hop count), rate limiter, body-size check, `express.json`, the `/api/v1` router, a 404 handler and the error handler. `x-powered-by` is off. |
| `config.ts` | Limits: 300 requests/minute/IP, 10 KB bodies. `TRUST_PROXY_HOPS`. `API_PREFIX`. |
| `routes/patients.ts` | The seven endpoints (below). Each validates its path ID, query and body with the shared schemas before touching the database. |
| `routes/patient-service.ts` | Create and edit rules: the duplicate check and optimistic locking. |
| `http/validate.ts` | `parse(schema, input)` → `400 VALIDATION_ERROR` via shared `validationError`; `parseId` (dashed UUID, any case, else 400); `NoQuerySchema` for routes that take no query. |
| `http/body-limit.ts` | The 10 KB cap, measured on `req.rawBody` (Cloud Functions parses bodies before Express, with its own 32 MB limit) or `Content-Length`. `express.json({ limit })` covers bodies that arrive unparsed (e.g. chunked, in tests). |
| `http/errors.ts`, `http/error-handler.ts` | `HttpError` and one builder per error code; the error handler maps everything to `{ error: { code, message, fields?, matches? } }`. body-parser errors become `413` / `400`; anything else is logged (`firebase-functions/logger`) and returned as a bare `500 INTERNAL_ERROR`. |

### Endpoints

| Method | Route | Success | Notes |
| ------ | ----- | ------- | ----- |
| `GET` | `/api/v1/patients` | `200 { data, total, page, pageSize }` | `ListQuerySchema`. Runs `ListPatients` and `CountPatients` in parallel. |
| `GET` | `/api/v1/patients/stats` | `200 { total, byStatus }` | Every status present, zeros included. |
| `GET` | `/api/v1/patients/:id` | `200` patient | Includes `version`. |
| `GET` | `/api/v1/patients/:id/history` | `200 { data: [...] }` | One entry per save, newest first: `{ changedAt, status: { from, to } \| null, changes: [{ field, from, to }] }` (D-051). 404 if the patient is missing or deleted. |
| `POST` | `/api/v1/patients` | `201` patient, `Location` header | Duplicate check, then `CreatePatient`. |
| `PATCH` | `/api/v1/patients/:id` | `200` patient | Optimistic locking and duplicate check (below). |
| `DELETE` | `/api/v1/patients/:id` | `204`, no body | `SoftDeletePatient`; 404 if missing or already deleted. |

- Every route rejects unknown query parameters; `POST` and `PATCH` accept only `confirmDuplicate=true`.
- A malformed `:id` is `400` with `fields.id`; a well-formed ID that isn't an active patient is `404`.

### Create and edit rules

- **Duplicate check (D-038):** fetch the non-deleted patients with the same date of birth, then shared's `checkDuplicates`. Exact → `409 DUPLICATE_PATIENT` with `matches` (never overridable); same name and DOB elsewhere → `409 POSSIBLE_DUPLICATE` with `matches`, unless `?confirmDuplicate=true`. If two saves race past the check, the unique `dedupeKey` rejects one, returned as `409 DUPLICATE_PATIENT` (no `matches`).
- **Edits (D-040):** read the patient (404 if gone); a `version` that doesn't match → `409 EDIT_CONFLICT` before any write. Merge the sent fields over the stored ones. The duplicate check runs only if the normalized name + DOB or the address changed. Then `UpdatePatient` (or `UpdatePatientWithStatusChange` when the status differs, which also writes the status history row), with a field-change row for every other field whose value differs (D-051), whose version-conditional `UPDATE` catches races → `409 EDIT_CONFLICT`. The response is the re-read patient.

### Rate limiting

`express-rate-limit` 8 with the default in-memory store: 300 requests per minute per client IP, `RateLimit` / `RateLimit-Policy` headers (draft 8), and `429 RATE_LIMITED` in the error shape. The key is `ipKeyGenerator(req.ip)` (IPv6 grouped by /56). `req.ip` comes from `X-Forwarded-For` through `trust proxy` set to a hop count (`TRUST_PROXY_HOPS = 2`: Hosting's edge, then Google's front end). With 1 hop, production gave every request through Hosting a fresh bucket, because `req.ip` was the edge's address, which changes per request. The direct `cloudfunctions.net` URL has one hop fewer, so a client there could spoof its IP with `X-Forwarded-For`; the app only uses the Hosting URL. The Functions emulator has no client IP, so local requests share one bucket. Each function instance keeps its own counts, so the limit is per instance.

### Build and deploy packaging

`npm run build` (root) runs `functions/scripts/build.mjs`: esbuild bundles `src/index.ts` with `@fakey/shared`, zod, express and express-rate-limit into `functions/dist/index.js` (CommonJS, Node 22, with a source map), and writes `functions/dist/package.json` listing only the external `firebase-functions` and `firebase-admin`. `firebase.json` sets `functions.source` to `functions/dist`, `runtime` to `nodejs22`, and a `predeploy` build. `dist/` is git-ignored.

### Local

`npm run emulators -w functions` builds, then starts the Data Connect and Functions emulators (project `demo-fakey`). The API is at `http://127.0.0.1:5001/demo-fakey/us-central1/api/api/v1/...`; the path the function sees is the same `/api/v1/...` as in production.

**Known platform behavior:** Cloud Functions parses JSON before Express, so a malformed JSON body is rejected by the platform with its own `400` page, not the API's error shape. The emulator's page includes a stack trace (it doesn't run with `NODE_ENV=production`); production returns a plain HTML `Bad Request` page with no details.

## Database layer (`functions/src/db/`)

The API reaches Postgres only through Data Connect's predefined operations (`dataconnect/connector/`), run by name through the Admin SDK (`firebase-admin` 14.6.0, `executeQuery` / `executeMutation` on connector `api`). Schema, operations and the workarounds they need are in `docs/live/database.md`.

| File | Contents |
| ---- | -------- |
| `client.ts` | The Data Connect client (service `fakey`, `us-central1`, connector `api`) and `runQuery` / `runMutation`. The Admin SDK uses the emulator when `DATA_CONNECT_EMULATOR_HOST` is set. |
| `patients.ts` | One typed function per operation: `listPatients` (page + total), `getStats`, `getPatient`, `findPatientsByDateOfBirth`, `getPatientHistory` (merges status and field-change rows into one entry per save by `changedAt`), `createPatient`, `updatePatient` (takes the current and next fields, builds the field-change rows, and picks the status-history mutation when the status changes) and `softDeletePatient`. Rows come back as shared's `Patient` and `PatientHistoryEntry` types. |
| `search.ts` | Escapes `\`, `%` and `_` in search text and builds the `ILIKE` contains pattern. |
| `ids.ts` | Formats Data Connect's hex UUIDs as dashed lowercase UUIDs; checks dashed UUIDs. |
| `errors.ts` | `DuplicateKeyError` (unique `dedupeKey` clash) and `EditConflictError` (failed version check), recognized from Data Connect's error messages. |

## API tests (`functions/test/`)

`npm test -w functions` runs Vitest with V8 coverage inside `firebase emulators:exec --only dataconnect --project demo-fakey`. Files run one at a time (one shared database, reset before each test); cleanup uses an ad hoc admin `deleteMany` and refuses to run unless `DATA_CONNECT_EMULATOR_HOST` is set. **Coverage of `functions/src` must be at least 90%** (lines, statements, functions, branches), enforced in `functions/vitest.config.ts`.

| Folder / file | What it covers |
| ------------- | -------------- |
| `db/` | Every database operation against the emulator, including races (Part 2a). |
| `unit/` | LIKE escaping, UUID formatting, database error mapping. |
| `api/read.test.ts` | List (defaults, page sizes, pagination, filters, both search modes, sort), every query allowlist, stats, get, history, malformed and missing IDs. |
| `api/write.test.ts` | Create, PATCH (partial, clearing, one history entry per save with its status and field changes, no entry for a no-op save, version), stale and simultaneous edits, delete. |
| `api/duplicates.test.ts` | Every duplicate case on create and edit, including simultaneous identical creates and edits. |
| `api/injection.test.ts` | The shared payload suite on every field, query parameter and path ID; wrong types; forbidden fields; literal search; SQL-shaped names round-trip. |
| `api/limits.test.ts` | `429` (the real 300 limit and per-IP buckets), `413` (declared, chunked and pre-parsed bodies), unknown routes, `500` without details. |
| `api/properties.test.ts` | fast-check: any valid patient is created, fetched and comes back as the schema normalized it. |
| `api/function.test.ts` | The export is a 2nd-gen HTTPS function in `us-central1`. |

## Seed script (`scripts/seed/`)

`npm run seed` (root) runs `scripts/seed/cli.ts` with `tsx`.

| File | Contents |
| ---- | -------- |
| `generate.ts` | `generateSeed({ total, deleted, today? })`: Faker 10 (`en_US`) with the fixed seed `20261212`, plus 13 hand-written edge cases (1- and 25-character names, a 25-character middle name, accents, hyphens, apostrophes, periods, 100-character street 1 and 2, a 50-character city, leading-zero ZIPs, both date-of-birth boundaries, a namesake pair and a twin pair). Random patients cycle through every state code, take dates of birth uniformly from 1900-01-01 to today, and skip accidental namesakes. Final statuses are split exactly 50/20/15/15 (Active/Onboarding/Inquiry/Churned); about a quarter move through `INQUIRY → ONBOARDING → ACTIVE → CHURNED` up to their final status. Random (never edge-case) patients are marked for deletion. Every record is checked with `PatientCreateSchema`. `FULL` is 1,000 patients / 20 deleted; `SMALL` (`--small`) is 50 / 2. |
| `load.ts` | The loader: the double-seed guard (`GET /patients/stats`, stop if `total > 0`), then every `POST` (the namesake with `?confirmDuplicate=true`), every status `PATCH` (with the `version` from the last response), every `DELETE`, then stats. Throttled to 270 requests/minute, retrying `429`, `5xx` and network errors up to 5 times (honouring `Retry-After`). `expectedStats` computes the counts the stats should show. |
| `cli.ts` | Flags `--small` and `--url`; the base URL (ending in `/api/v1`) comes from `--url`, else `SEED_API_URL`, else the local Functions emulator. Exits non-zero unless the final stats equal the expected counts. |
| `generate.test.ts` | One coverage test asserting every row of the spec's coverage table on the full data set, a determinism test, and a `--small` check. |

The full seed is about 1,400 requests and takes about 5–6 minutes. Expected stats for the full seed: 980 patients (Inquiry 145, Onboarding 195, Active 492, Churned 148).

## Production

| Piece | Value |
| ----- | ----- |
| Firebase project | `finni-take-home` |
| Site | https://finni-take-home.web.app (Hosting serves `web/dist/`; any path that isn't a file or `/api/**` gets `index.html`) |
| Caching | HTML `no-cache`, so a deploy shows at once; hashed files under `/assets/` are cached for a year (`immutable`). |
| API | https://finni-take-home.web.app/api/v1/... (Hosting rewrite `/api/**` → function `api`, `us-central1`) |
| Function | `api`, 2nd gen, Node 22, `us-central1` |
| Data Connect | service `fakey`, `us-central1`; Cloud SQL instance `fakey-fdc`, database `fdcdb` |

**Deploys are manual (D-049):** `npm run deploy` runs `deploy:db` (`firebase dataconnect:compile`, then `firebase deploy --only dataconnect`), `deploy:api` (`--only functions`, which builds the bundle via the `predeploy` hook) and `deploy:web` (builds `web/dist/`, then `--only hosting`), in that order, so the API never goes live before the schema and queries it needs. Each step can run on its own for a partial deploy. The first deploy created the Data Connect service and the Cloud SQL instance itself (no prompts). `dataconnect.yaml` sets `schemaValidation: 'STRICT'`; when the database schema differs, the CLI shows the SQL and asks before running it (destructive changes are labelled). There are no production secrets yet.

## Tooling

- **Node 22**, pinned in `.nvmrc` and in every `package.json` `engines` field.
- **TypeScript 6.0.3**, strict. `tsconfig.base.json` holds the shared compiler options, and each workspace extends it. Type checking is `tsc --noEmit`; nothing is compiled yet.
- **ESLint** (flat config in `eslint.config.js`): `@eslint/js` recommended, typescript-eslint `recommendedTypeChecked`, and React Hooks rules for `web/`.
- **Prettier** (`.prettierrc.json`). `docs/` is excluded so hand-written docs keep their formatting.
- **Vitest** in each workspace (`vitest.config.ts`), run for all workspaces by `npm test` at the root. `shared/` runs with V8 coverage (`@vitest/coverage-v8`) and a 100% threshold.
- **fast-check** for property-based tests in `shared/`.
- **Firebase CLI** (`firebase-tools`) is a pinned root dev dependency, run with `npx firebase`. `.firebaserc` points at the `finni-take-home` project. `firebase.json` configures Data Connect (`source: dataconnect`) and the Data Connect emulator (port 9399, UI off, single-project mode).

## CI

`.github/workflows/ci.yml` runs on every push and pull request: `npm ci`, lint, typecheck, build (bundles the function), test and `npm audit --omit=dev --audit-level=high`. The `functions/` tests start the Data Connect emulator themselves (`firebase emulators:exec`); it downloads its binary on first use and needs no Java. CI never deploys (D-049).

A pre-push git hook (`.githooks/pre-push`, enabled by the root `prepare` script setting `core.hooksPath`) runs `npm run check`: lint, typecheck, build, test and the same audit as CI.
