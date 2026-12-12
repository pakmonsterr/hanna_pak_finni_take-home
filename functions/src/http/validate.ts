/**
 * Request validation with the shared Zod schemas. Failures become
 * `400 VALIDATION_ERROR` with per-field messages (shared `validationError`).
 */
import { validationError } from '@fakey/shared';
import { z } from 'zod';
import { isUuid } from '../db/ids';
import { HttpError } from './errors';

export function parse<S extends z.ZodType>(
  schema: S,
  input: unknown,
  message?: string,
): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw new HttpError(400, validationError(result.error, message));
  return result.data;
}

/** Routes that take no query parameters reject any (spec: Input security). */
export const NoQuerySchema = z.strictObject({}, { error: 'Query must be an object of parameters' });

export const INVALID_ID_MESSAGE = 'Must be a valid patient ID';

/** A patient ID path parameter: a dashed UUID, or `400` (never sent to the database). */
export function parseId(id: unknown): string {
  if (typeof id === 'string' && isUuid(id)) return id.toLowerCase();
  throw new HttpError(
    400,
    validationError(
      new z.ZodError([{ code: 'custom', path: ['id'], message: INVALID_ID_MESSAGE, input: id }]),
      'Invalid patient ID',
    ),
  );
}
