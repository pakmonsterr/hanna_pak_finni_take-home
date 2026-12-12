/**
 * Errors the routes throw; the error handler turns them into the spec's
 * `{ error: { code, message, fields?, matches? } }` responses.
 */
import { apiError, type ApiError, type ErrorCode, type Patient } from '@fakey/shared';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly body: ApiError,
  ) {
    super(body.error.message);
    this.name = 'HttpError';
  }
}

const error = (status: number, code: ErrorCode, message: string, matches?: Patient[]) =>
  new HttpError(status, apiError(code, message, matches === undefined ? {} : { matches }));

export const notFound = () => error(404, 'NOT_FOUND', 'Patient not found');
export const routeNotFound = () => error(404, 'NOT_FOUND', 'Route not found');
export const editConflict = () =>
  error(409, 'EDIT_CONFLICT', 'This patient was changed by someone else. Reload and try again.');
export const duplicatePatient = (matches?: Patient[]) =>
  error(409, 'DUPLICATE_PATIENT', 'This patient already exists.', matches);
export const possibleDuplicate = (matches: Patient[]) =>
  error(
    409,
    'POSSIBLE_DUPLICATE',
    'A patient with the same name and date of birth exists at a different address.',
    matches,
  );
export const payloadTooLarge = () => error(413, 'PAYLOAD_TOO_LARGE', 'Request body too large');
export const rateLimited = () =>
  error(429, 'RATE_LIMITED', 'Too many requests. Try again in a minute.');
export const internalError = () => error(500, 'INTERNAL_ERROR', 'Unexpected server error');
export const malformedJson = () =>
  new HttpError(
    400,
    apiError('VALIDATION_ERROR', 'Request body is not valid JSON', { fields: {} }),
  );
