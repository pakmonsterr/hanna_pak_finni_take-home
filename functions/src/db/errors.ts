/**
 * Database errors the API turns into specific responses. Data Connect reports
 * both as a `query-error` whose message names the cause (verified on the
 * emulator in the Part 2a spike):
 *
 * - Unique `dedupeKey` clash: "violates SQL unique constraint: patient_dedupeKey_uidx (aborted)"
 * - Failed version check: "EDIT_CONFLICT (aborted)\n(rolled back) (aborted)",
 *   the message of the `@check` in `UpdatePatient*`.
 */

/** An active patient with the same `dedupeKey` already exists (D-039). */
export class DuplicateKeyError extends Error {
  constructor() {
    super('A patient with the same dedupe key already exists');
    this.name = 'DuplicateKeyError';
  }
}

/** The patient's version changed (or it was deleted) since the edit started (D-040). */
export class EditConflictError extends Error {
  constructor() {
    super('The patient was changed since this edit started');
    this.name = 'EditConflictError';
  }
}

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export function isDedupeKeyViolation(error: unknown): boolean {
  const message = messageOf(error);
  return /unique constraint/i.test(message) && /dedupe_?key/i.test(message);
}

export function isEditConflict(error: unknown): boolean {
  return messageOf(error).startsWith('EDIT_CONFLICT');
}

/** Rethrows a known database error as its typed error; other errors pass through. */
export function translateWriteError(error: unknown): never {
  if (isDedupeKeyViolation(error)) throw new DuplicateKeyError();
  if (isEditConflict(error)) throw new EditConflictError();
  throw error;
}
