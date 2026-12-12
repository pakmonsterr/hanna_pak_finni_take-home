/**
 * The API's single error shape (spec: Errors):
 *
 *   { "error": { "code": "VALIDATION_ERROR", "message": "...", "fields": { "zip": "Must be 5 digits" } } }
 *
 * `fields` is only present on validation errors. Duplicate errors carry the
 * matching patients in `matches`.
 */
import type { z } from 'zod';
import type { Patient } from './responses';

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'NOT_FOUND',
  'DUPLICATE_PATIENT',
  'POSSIBLE_DUPLICATE',
  'EDIT_CONFLICT',
  'PAYLOAD_TOO_LARGE',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** Field name (dot-separated path) → one message for that field. */
export type FieldErrors = Record<string, string>;

export interface ApiErrorBody {
  code: ErrorCode;
  message: string;
  fields?: FieldErrors;
  matches?: Patient[];
}

export interface ApiError {
  error: ApiErrorBody;
}

export const DEFAULT_VALIDATION_MESSAGE = 'Invalid input';
export const UNKNOWN_FIELD_MESSAGE = 'Unknown field';

/** Builds any error response body. */
export function apiError(
  code: ErrorCode,
  message: string,
  extra: Pick<ApiErrorBody, 'fields' | 'matches'> = {},
): ApiError {
  return { error: { code, message, ...extra } };
}

/**
 * Turns a Zod error into a `VALIDATION_ERROR` body.
 *
 * - Each field gets the first message reported for it, so the form shows one
 *   error per input.
 * - Unknown keys are listed in `fields` as "Unknown field".
 * - An issue about the whole input (e.g. the body isn't an object, or a PATCH
 *   changes nothing) becomes the top-level `message`; otherwise `message` is
 *   the `fallbackMessage`.
 */
export function validationError(
  zodError: z.ZodError,
  fallbackMessage: string = DEFAULT_VALIDATION_MESSAGE,
): ApiError {
  // A Map, not an object: hostile keys such as `constructor` or `__proto__`
  // must be reported like any other unknown field, never read from or written
  // to a prototype.
  const fields = new Map<string, string>();
  let rootMessage: string | undefined;

  const setField = (field: string, message: string) => {
    if (!fields.has(field)) fields.set(field, message);
  };

  for (const issue of zodError.issues) {
    const path = issue.path.map(String).join('.');
    if (issue.code === 'unrecognized_keys') {
      for (const key of issue.keys)
        setField(path === '' ? key : `${path}.${key}`, UNKNOWN_FIELD_MESSAGE);
    } else if (path === '') {
      rootMessage ??= issue.message;
    } else {
      setField(path, issue.message);
    }
  }

  return apiError('VALIDATION_ERROR', rootMessage ?? fallbackMessage, {
    fields: Object.fromEntries(fields),
  });
}
