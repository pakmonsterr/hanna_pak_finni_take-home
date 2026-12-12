import { describe, expect, it } from 'vitest';
import { createPatientSchemas, PATIENT_MESSAGES, PatientUpdateSchema } from '../src/patient';
import { MESSAGES } from '../src/text';
import { errorFor, fieldErrors, OPTIONAL_FIELDS, REQUIRED_FIELDS, validPatient } from './helpers';

const update = (body: Record<string, unknown>) =>
  PatientUpdateSchema.safeParse({ version: 1, ...body });

describe('PatientUpdateSchema: partial updates', () => {
  it('accepts every field at once', () => {
    expect(PatientUpdateSchema.parse({ ...validPatient(), version: 3 })).toEqual({
      ...validPatient(),
      version: 3,
    });
  });

  it.each(Object.entries(validPatient()))('accepts %s on its own', (field, value) => {
    expect(update({ [field]: value }).data).toEqual({ [field]: value, version: 1 });
  });

  it('leaves missing fields out of the result, so they are not changed', () => {
    const result = update({ city: 'Chicago' });
    expect(result.data).toEqual({ city: 'Chicago', version: 1 });
    expect(Object.keys(result.data ?? {})).toEqual(['city', 'version']);
  });

  it('requires at least one field besides version', () => {
    const result = PatientUpdateSchema.safeParse({ version: 1 });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.message)).toEqual([PATIENT_MESSAGES.noChanges]);
  });

  it('applies the same rules as create to each field sent', () => {
    expect(fieldErrors(PatientUpdateSchema, { version: 1, zip: '1234', firstName: '<b>' })).toEqual(
      {
        zip: PATIENT_MESSAGES.zip,
        firstName: MESSAGES.nameCharacters,
      },
    );
  });

  it('trims and normalizes like create', () => {
    expect(update({ firstName: '  José ' }).data).toEqual({ firstName: 'José', version: 1 });
  });

  it('uses the given "today" for date of birth', () => {
    const { PatientUpdateSchema: schema } = createPatientSchemas(() => '2000-01-01');
    expect(errorFor(schema, { version: 1, dateOfBirth: '2000-01-02' }, 'dateOfBirth')).toBe(
      PATIENT_MESSAGES.dateInFuture,
    );
    expect(schema.safeParse({ version: 1, dateOfBirth: '2000-01-01' }).success).toBe(true);
  });
});

describe('PatientUpdateSchema: clearing fields', () => {
  it.each(OPTIONAL_FIELDS)(
    '%s can be cleared with null, an empty string or whitespace',
    (field) => {
      for (const value of [null, '', '   ']) {
        expect(update({ [field]: value }).data).toEqual({ [field]: null, version: 1 });
      }
    },
  );

  it.each(REQUIRED_FIELDS)('%s cannot be cleared', (field) => {
    for (const value of [null, '', '   ']) {
      expect(errorFor(PatientUpdateSchema, { version: 1, [field]: value }, field)).toBe(
        MESSAGES.required,
      );
    }
  });
});

describe('PatientUpdateSchema: version (D-040)', () => {
  it('is required', () => {
    expect(errorFor(PatientUpdateSchema, { city: 'Chicago' }, 'version')).toBe(MESSAGES.required);
  });

  it.each([1, 2, 1000, Number.MAX_SAFE_INTEGER])('accepts %d', (version) => {
    expect(update({ city: 'Chicago', version }).data?.version).toBe(version);
  });

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, Number.POSITIVE_INFINITY, Number.NaN])(
    'rejects %d',
    (version) => {
      expect(errorFor(PatientUpdateSchema, { city: 'Chicago', version }, 'version')).toBe(
        PATIENT_MESSAGES.version,
      );
    },
  );

  it.each(['1', null, true, [], {}, [1]])('rejects the non-number %j', (version) => {
    expect(errorFor(PatientUpdateSchema, { city: 'Chicago', version }, 'version')).toBe(
      PATIENT_MESSAGES.version,
    );
  });
});

describe('PatientUpdateSchema: request shape', () => {
  it.each(['id', 'createdAt', 'updatedAt', 'deletedAt', 'dedupeKey', 'extra'])(
    'rejects the unknown field %s',
    (key) => {
      expect(fieldErrors(PatientUpdateSchema, { version: 1, city: 'Chicago', [key]: 'x' })).toEqual(
        { [key]: 'Unknown field' },
      );
    },
  );

  it.each([null, 'x', 1, [], [{ version: 1, city: 'Chicago' }]])('rejects a %j body', (body) => {
    expect(PatientUpdateSchema.safeParse(body).error?.issues[0]?.message).toBe(
      PATIENT_MESSAGES.body,
    );
  });
});
