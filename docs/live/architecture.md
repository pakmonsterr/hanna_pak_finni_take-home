# Architecture

_Last updated: 2026-12-12_

How the system is built and run. Only what exists in the repo today is described here; later phases add the backend, database and frontend.

## Repo layout

An npm workspaces monorepo (D-031):

| Folder       | Package            | Contents today |
| ------------ | ------------------ | -------------- |
| `shared/`    | `@fakey/shared`    | Placeholder test only. Zod schemas arrive in Phase 1. |
| `functions/` | `@fakey/functions` | Placeholder test only. The Express API arrives in Phase 3. |
| `web/`       | `@fakey/web`       | Placeholder test only. The React app arrives in Phase 6. |

## Tooling

- **Node 22**, pinned in `.nvmrc` and in every `package.json` `engines` field.
- **TypeScript 6.0.3**, strict. `tsconfig.base.json` holds the shared compiler options, and each workspace extends it. Type checking is `tsc --noEmit`; nothing is compiled yet.
- **ESLint** (flat config in `eslint.config.js`): `@eslint/js` recommended, typescript-eslint `recommendedTypeChecked`, and React Hooks rules for `web/`.
- **Prettier** (`.prettierrc.json`). `docs/` is excluded so hand-written docs keep their formatting.
- **Vitest** in each workspace (`vitest.config.ts`), run for all workspaces by `npm test` at the root.
- **Firebase CLI** (`firebase-tools`) is a pinned root dev dependency, run with `npx firebase`. `.firebaserc` points at the `finni-take-home` project.

## CI

`.github/workflows/ci.yml` runs on every push and pull request: `npm ci`, lint, typecheck, test and `npm audit --omit=dev --audit-level=high` (D-041). There's no deploy job yet; it's added in Phase 5.
