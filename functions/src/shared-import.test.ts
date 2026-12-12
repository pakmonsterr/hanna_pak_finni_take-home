import { PatientCreateSchema, validationError } from '@fakey/shared';
import { REJECTED_TEXT } from '@fakey/shared/test/payloads';
import { describe, expect, it } from 'vitest';

// Proves the API workspace can import the shared schemas and the shared payload list.
describe('functions → @fakey/shared', () => {
  it('validates with the shared schema and builds the shared error shape', () => {
    const result = PatientCreateSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) expect(validationError(result.error).error.code).toBe('VALIDATION_ERROR');
    expect(REJECTED_TEXT.length).toBeGreaterThan(0);
  });
});
