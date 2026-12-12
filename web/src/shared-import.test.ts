import { createPatientSchemas, STATE_CODES, todayInLocalZone } from '@fakey/shared';
import { describe, expect, it } from 'vitest';

// Proves the web workspace can import the shared schemas (the form will use local "today").
describe('web → @fakey/shared', () => {
  it('builds the form schemas with the local date', () => {
    const { PatientCreateSchema } = createPatientSchemas(todayInLocalZone);
    expect(PatientCreateSchema.safeParse({}).success).toBe(false);
    expect(STATE_CODES).toContain('PR');
  });
});
