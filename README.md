# Fakey

**Live site: [https://finni-take-home.web.app](https://finni-take-home.web.app)**

A patient management web app, built for the Finni Health SWE II take-home with spec-driven, AI-assisted development.

- **Spec:** [`docs/implemented/initial-site-spec.md`](docs/implemented/initial-site-spec.md)
- **Implementation plan and progress:** [`docs/implemented/initial-implementation-plan.md`](docs/implemented/initial-implementation-plan.md)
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
e2e/         The one Playwright end-to-end test (local only)
```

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
| `npm run build`                  | Bundles the API into `functions/dist/` and builds the web app into `web/dist/` (the deploy folders)                                                                    |
| `npm test`                       | Vitest in every workspace. `functions/` runs inside the Data Connect emulator.                                                                                         |
| `npm run test:e2e`               | The Playwright end-to-end test with an axe accessibility scan (local only, see Testing).                                                                               |
| `npm run dev`                    | Starts the emulators and the web app (http://localhost:5173) together. Seed the empty emulator with `npm run seed -- --small`.                                         |
| `npm run emulators -w functions` | Builds, then starts the Data Connect and Functions emulators (project `demo-fakey`). The API is at `http://127.0.0.1:5001/demo-fakey/us-central1/api/api/v1/patients`. |
| `npm run seed`                   | Loads 1,000 fictional patients through the API (see below)                                                                                                             |
| `npm run check`                  | Runs everything CI runs (lint and formatting, typecheck, build, tests, audit). Runs automatically before every `git push`.                                             |
| `npm run deploy`                 | Deploys everything to production, in order: database, then API, then web app                                                                                           |
| `npm run deploy:db`              | Pre-checks, then deploys the Data Connect schema and connector (only needed when `dataconnect/` changes)                                                               |
| `npm run deploy:api`             | Builds and deploys only the `api` Cloud Function                                                                                                                       |
| `npm run deploy:web`             | Builds and deploys only the web app to Hosting (fastest; for frontend-only changes)                                                                                    |

## Local development

```bash
npm run dev
```

In a second terminal, once the emulators are up:

```bash
npm run seed -- --small
```

Open http://localhost:5173. The emulators start empty each time and keep nothing after they stop. Vite reloads the app on every change; API changes need `npm run dev` restarted (the function is bundled when the emulators start).

## Testing

- **Unit and integration:** `npm test`. `shared/` must keep 100% coverage and `functions/` 90% (enforced by Vitest thresholds); `web/` has no coverage gate (D-049).
- **End-to-end:** `npm run test:e2e`. It reuses a running `npm run dev` or starts one, seeds the emulator with `--small` if it's empty, then adds a patient, finds them by search, changes their status and deletes them, with one axe scan (all rules, zero violations allowed) while the drawer is open. It runs locally only, not in CI (D-049). The first time, install its browser with `npx playwright install chromium`.

## Seeding

`npm run seed` generates the same 1,000 fictional patients every time (Faker with a fixed seed, plus hand-written edge cases) and loads them through the API, throttled under the rate limit (about 5 minutes). It refuses to run if the database already has patients.

- Local: start the emulators (`npm run emulators -w functions`), then `npm run seed`.
- Small (50 patients, for the end-to-end test): `npm run seed -- --small`.
- Another API: `npm run seed -- --url https://finni-take-home.web.app/api/v1`, or set `SEED_API_URL`.

## Deploys

Deploys are manual (D-049), from a machine where `npx firebase login` has been run. Deploy only the part that changed:

| Changed                                         | Command                                                              |
| ----------------------------------------------- | -------------------------------------------------------------------- |
| Only the web app (`web/`)                       | `npm run deploy:web`                                                 |
| Only API logic (`functions/`, `shared/`)        | `npm run deploy:api`, then `npm run deploy:web` if `shared/` changed |
| The database schema or queries (`dataconnect/`) | `npm run deploy`                                                     |
| Not sure                                        | `npm run deploy`                                                     |

`npm run deploy` runs all three **in order: database, then API, then web app**, so the API never goes live before the tables and queries it needs.

- `deploy:db` first runs `firebase dataconnect:compile`, which checks the schema and connector against the project the same way the deploy does, so problems surface before anything uploads.
- Database changes show Firebase prompts (`schemaValidation: STRICT`): a list of "breaking" connector changes to acknowledge, and the SQL migration to approve. Destructive changes are labelled; stop and check before approving those. Frontend- and API-only deploys show no prompts.
- Once real users depend on the site, make connector changes backward compatible (new inputs optional, old operations marked `@retired` until the next deploy) so a deploy never breaks the version still running.

The API is the `api` function (`us-central1`), and Hosting serves `web/dist/` with `/api/**` rewritten to it. The site is at https://finni-take-home.web.app.

## Environment variables

`.env.example` lists every variable with no real values. Copy it to `.env` for local overrides; `.env` files are git-ignored. Production secrets would live in Google Secret Manager (`defineSecret`); the app has none yet.

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs lint, typecheck, build, tests and `npm audit` (production dependencies, high and critical) on every push and pull request. CI doesn't deploy; deploys are manual (see above).

A git pre-push hook (`.githooks/pre-push`) runs `npm run check`, the same checks as CI, before every push, so a push that would fail CI is stopped locally. `npm install` turns the hook on (the `prepare` script sets `core.hooksPath`). Skip it in an emergency with `git push --no-verify`.
