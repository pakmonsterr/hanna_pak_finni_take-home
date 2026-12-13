# AGENTS.md

## Asking questions

- At any point, ask as many multiple-choice questions as needed to make decisions, handle uncertainty, or clarify anything unclear.

## Workflow

1. Write a comprehensive site spec covering all behavior (in `docs/plans/`; the first one, now built, is `docs/implemented/initial-site-spec.md`).
2. Turn it into a phased implementation plan.
3. Carry out the plan phase by phase.

Don't write app code before the spec and plan exist.

When carrying out an implementation plan, follow its "Execution rules for agents" and "Human action protocol" (the first plan, `docs/implemented/initial-implementation-plan.md`, defines them). At any step marked **🧑 HUMAN ACTION** or **🧑 HUMAN CHECK**, stop, tell me exactly what to do or check, and wait for my confirmation before continuing.

## Before pushing

- Run `npm run check` (the same checks as CI) and make sure it passes before every push. The pre-push hook runs it too; never bypass it with `--no-verify` without asking me.

## Docs

- Every file under `docs/` has a `_Last updated: YYYY-MM-DD_` line under its title. Update it whenever the file changes.
- `docs/plans/` holds specs and plans not yet built. Once a spec has been fully implemented, move it to `docs/implemented/`.
- `docs/live/` describes the system as it is now and must be kept in step with the code. Every change to the site (architecture, database, API or behavior) must update the matching doc in `docs/live/` in the same commit.

## Decision log

- Log every project decision in `docs/decisions.md`.
- Only log big decisions an interviewer would ask about: architecture, stack, data model, scope, security and process. Implementation details (tooling config, library internals, query tactics, specific limits) go in the plan's Handoff notes or `docs/live/`, not the log.
- Keep decision IDs stable. Don't renumber when an entry is removed.
- Never write a justification yourself. Ask me for my own justification and enter it in the Justification column. Paraphrasing and tightening it to 1–2 sentences is fine, but don't add any reasoning I didn't give.
- Until I give my justification, leave the decision unlogged or mark it as pending.
