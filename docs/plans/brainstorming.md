# Brainstorming

_Last updated: 2026-12-12_

Exploratory notes. Nothing here is decided or describes the live site. Decisions go in `docs/decisions.md`.

## Take-home prompt

> For the take-home, build a web app that lets providers enter and view patient information. Please use fictional data. The app should track:
>
> - First, middle, and last name
> - Date of birth
> - Status (Inquiry, Onboarding, Active, Churned)
> - Address
>
> Use whatever stack you like. The app should have a frontend that talks to a backend via APIs, and a database that the backend uses to store the data.
> Feel free to use component libraries, frameworks, and AI tools. We're looking at UI/UX and code quality, and we'll want to hear about your decisions and assumptions.

## Additional guidance from the interviewer

- Use robust libraries with lots of features.
- Firebase was suggested for the backend.

## Context

- A Firebase project already exists. This is my first time using Firebase.

## Open questions

### How does the frontend talk to a backend "via APIs"?

**Resolved:** Cloud Functions REST API (D-003).

Firebase apps often have the browser talk straight to the database, with no API of your own in between. The prompt asks for a frontend → backend API → database setup, so this needs deciding. Options:

- **Cloud Functions REST API:** HTTP endpoints (e.g. Express) run as Cloud Functions. The frontend calls `GET /patients`, `POST /patients` and so on, and only the functions touch the database. The frontend is a separate single-page app on Firebase Hosting.
- **Full-stack framework on App Hosting:** e.g. Next.js, where API routes and UI share one codebase, deployed with Firebase App Hosting. Fewer moving parts to wire up, but App Hosting is newer.
- **Firestore SDK from the browser:** the frontend reads/writes Firestore directly and Security Rules enforce access. Least code, but there is no real API layer.

### Which Firebase database?

**Resolved:** Data Connect, for partial-match search (D-007).

- **Cloud Firestore:** NoSQL documents. Each patient is a document in a `patients` collection, with no fixed schema enforced by the database (validation lives in code). Mature, well documented, generous free tier.
- **Data Connect:** Postgres (Cloud SQL) with a generated GraphQL API and typed SDKs. Real schema, relations and SQL, but newer, fewer examples, and needs billing.

Note: deploying Cloud Functions needs the Blaze (pay-as-you-go) plan in any case. Blaze still includes free monthly allowances, so billing must be turned on either way. (Billing account added.)

#### Firestore

- **Pros:** serverless and scales to zero, so there's no cost when idle. It's the most documented Firebase database. Flexible documents make schema changes easy, and the emulator is solid for local development.
- **Cons:** no schema in the database, so validation lives in the API. No joins. No built-in text search: a name search like "contains 'smi'" isn't possible natively, only exact or prefix matches, unless you filter in code or add a search service. Queries that combine filters and sorting need composite indexes.
- **Scale:** scales automatically. Practical limits are per document (about 1 sustained write/sec to a single document, 1 MiB max size), not per user. The free allowance is 50K reads and 20K writes per day. A clinic's worth of providers is nowhere near any limit.

#### Data Connect (Postgres)

- **Pros:** a real relational schema with types and constraints enforced by the database. Full SQL power: case-insensitive partial search (`ILIKE`), joins and flexible sorting/filtering. Typed SDKs are generated from the schema.
- **Cons:** newer, with fewer tutorials and Stack Overflow answers, which matters for a first-time Firebase user. More setup (schema files, connectors, a Cloud SQL instance). The Cloud SQL instance runs all the time, so it costs money even when idle, beyond any free trial.
- **Scale:** limited by the size of the Cloud SQL instance. The smallest tiers cap concurrent database connections at a few dozen, and growing means upgrading the instance by hand. That's still far more than a few providers need.

#### Users

Since the frontend only talks to the API, the number of users mostly affects Cloud Functions (which auto-scale instances, with 2nd-gen functions serving many requests per instance) rather than the database. For this app's likely scale (a handful of providers, hundreds to thousands of patients), neither database is the bottleneck. The deciding factors are developer experience, query needs (like name search) and cost.

### Authentication

**Resolved:** deferred to `plans/authentication.md` (D-034).

Parked for now. Should providers sign in (Firebase Auth), or should the app stay open with the gap stated as an assumption?
