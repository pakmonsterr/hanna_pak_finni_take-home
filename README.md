# Fakey

A patient management web app, built for the Finni Health SWE II take-home with spec-driven, AI-assisted development.

- **Spec:** [`docs/plans/initial-site-spec.md`](docs/plans/initial-site-spec.md)
- **Implementation plan and progress:** [`docs/plans/initial-implementation-plan.md`](docs/plans/initial-implementation-plan.md)
- **Decisions:** [`docs/decisions.md`](docs/decisions.md)
- **How the system works now:** [`docs/live/`](docs/live/)

## Stack

React + Vite + Mantine on Firebase Hosting, an Express REST API on Cloud Functions, and Firebase Data Connect (Postgres). Validation uses shared Zod schemas. Everything is TypeScript, in an npm workspaces monorepo.

## Repo layout

```
web/         React + Vite frontend (workspace)
functions/   Express API on Cloud Functions (workspace)
shared/      Zod schemas and inferred types (workspace)
docs/        Specs, plans, decisions and live docs
dataconnect/ Data Connect schema and operations
scripts/     Seed script (workspace)
hosting/     Placeholder page served by Hosting until the web app is built
```

`e2e/` is added in a later phase.

## Prerequisites

- **Node.js 22** (see `.nvmrc`). With nvm: `nvm install && nvm use`.
- **npm 10 or later** (ships with Node 22).
- **Java is not required** for the emulators this project uses (Functions, Hosting, Data Connect).

## Setup

```bash
npm install
```

The Firebase CLI is a pinned dev dependency, so use it through `npx`:

```bash
npx firebase login
```

```bash
npx firebase projects:list
```

The Firebase project ID is set in `.firebaserc`.

## Scripts

Run from the repo root:

| Script                           | What it does                                                                                                                                                           |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                   | ESLint, then a Prettier formatting check                                                                                                                               |
| `npm run format`                 | Formats every file with Prettier                                                                                                                                       |
| `npm run typecheck`              | `tsc --noEmit` in every workspace                                                                                                                                      |
| `npm run build`                  | Bundles the API into `functions/dist/` (the deploy folder)                                                                                                             |
| `npm test`                       | Vitest in every workspace. `functions/` runs inside the Data Connect emulator.                                                                                         |
| `npm run dev`                    | Starts the emulators and the web app (http://localhost:5173) together. Seed the empty emulator with `npm run seed -- --small`.                                         |
| `npm run emulators -w functions` | Builds, then starts the Data Connect and Functions emulators (project `demo-fakey`). The API is at `http://127.0.0.1:5001/demo-fakey/us-central1/api/api/v1/patients`. |
| `npm run seed`                   | Loads 1,000 fictional patients through the API (see below)                                                                                                             |
| `npm run deploy`                 | Builds, then `firebase deploy` of Data Connect, Functions and Hosting to production                                                                                    |

Local development is documented here as later phases add it.

## Seeding

`npm run seed` generates the same 1,000 fictional patients every time (Faker with a fixed seed, plus hand-written edge cases) and loads them through the API, throttled under the rate limit (about 5 minutes). It refuses to run if the database already has patients.

- Local: start the emulators (`npm run emulators -w functions`), then `npm run seed`.
- Small (50 patients, for the end-to-end test): `npm run seed -- --small`.
- Another API: `npm run seed -- --url https://finni-take-home.web.app/api/v1`, or set `SEED_API_URL`.

## Deploys

Deploys are manual (D-049), from a machine where `npx firebase login` has been run:

```bash
npm run deploy
```

It builds the API bundle and deploys the Data Connect schema and connector (`schemaValidation: STRICT`, so the CLI asks before running any SQL migration), the `api` function (`us-central1`) and Hosting (`/api/**` rewritten to the function). The site is at https://finni-take-home.web.app.

## Environment variables

`.env.example` lists every variable with no real values. Copy it to `.env` for local overrides; `.env` files are git-ignored. Production secrets would live in Google Secret Manager (`defineSecret`); the app has none yet.

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs lint, typecheck, tests and `npm audit` (production dependencies, high and critical) on every push and pull request. CI doesn't deploy; deploys are manual (see above).
