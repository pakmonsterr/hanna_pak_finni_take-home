import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { todayInLatestZone, todayInLocalZone } from '../src/dates';
import {
  apiError,
  DEFAULT_VALIDATION_MESSAGE,
  ERROR_CODES,
  UNKNOWN_FIELD_MESSAGE,
  validationError,
} from '../src/errors';
import { PATIENT_MESSAGES, PatientCreateSchema, PatientUpdateSchema } from '../src/patient';
import { codePointLength, MESSAGES, normalizeText } from '../src/text';
import { validPatient } from './helpers';

const zodError = (schema: z.ZodType, input: unknown) => {
  const result = schema.safeParse(input);
  if (result.success) throw new Error('expected a validation failure');
  return result.error;
};

describe('apiError', () => {
  it('builds the spec error shape without fields', () => {
    expect(apiError('NOT_FOUND', 'Patient not found')).toEqual({
      error: { code: 'NOT_FOUND', message: 'Patient not found' },
    });
  });

  it('includes fields and matches when given', () => {
    expect(apiError('VALIDATION_ERROR', 'Bad', { fields: { zip: 'Must be 5 digits' } })).toEqual({
      error: { code: 'VALIDATION_ERROR', message: 'Bad', fields: { zip: 'Must be 5 digits' } },
    });
    expect(apiError('POSSIBLE_DUPLICATE', 'Maybe', { matches: [] })).toEqual({
      error: { code: 'POSSIBLE_DUPLICATE', message: 'Maybe', matches: [] },
    });
  });

  it('covers every code the spec lists', () => {
    expect(ERROR_CODES).toEqual(
      expect.arrayContaining([
        'VALIDATION_ERROR',
        'NOT_FOUND',
        'DUPLICATE_PATIENT',
        'POSSIBLE_DUPLICATE',
        'EDIT_CONFLICT',
      ]),
    );
  });
});

describe('validationError', () => {
  it('maps each invalid field to one message, with the default top-level message', () => {
    const error = zodError(PatientCreateSchema, validPatient({ zip: '1234', firstName: '' }));
    expect(validationError(error)).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: DEFAULT_VALIDATION_MESSAGE,
        fields: { zip: PATIENT_MESSAGES.zip, firstName: MESSAGES.required },
      },
    });
  });

  it('uses a custom top-level message', () => {
    const error = zodError(PatientCreateSchema, validPatient({ zip: '' }));
    expect(validationError(error, 'Invalid patient data').error.message).toBe(
      'Invalid patient data',
    );
  });

  it('keeps only the first message for a field', () => {
    const schema = z.object({ a: z.string().min(5, 'too short').regex(/^\d+$/, 'digits only') });
    expect(zodError(schema, { a: 'ab' }).issues).toHaveLength(2);
    expect(validationError(zodError(schema, { a: 'ab' })).error.fields).toEqual({ a: 'too short' });
  });

  it('lists each unknown key as a field', () => {
    const error = zodError(PatientCreateSchema, validPatient({ foo: 1, bar: 2 }));
    expect(validationError(error).error.fields).toEqual({
      foo: UNKNOWN_FIELD_MESSAGE,
      bar: UNKNOWN_FIELD_MESSAGE,
    });
  });

  it('reports prototype-named keys as own fields, never via the prototype', () => {
    const hostile = JSON.parse('{"__proto__": 1, "constructor": 1, "toString": 1}') as Record<
      string,
      unknown
    >;
    const fields =
      validationError(zodError(PatientCreateSchema, { ...validPatient(), ...hostile })).error
        .fields ?? {};
    for (const key of ['__proto__', 'constructor', 'toString']) {
      expect(Object.hasOwn(fields, key), key).toBe(true);
      expect(fields[key]).toBe(UNKNOWN_FIELD_MESSAGE);
    }
    expect(Object.getPrototypeOf(fields)).toBe(Object.prototype);
  });

  it('joins nested paths with dots, including unknown nested keys', () => {
    const schema = z.strictObject({
      address: z.strictObject({ zip: z.string() }),
      tags: z.array(z.string()),
    });
    const error = zodError(schema, { address: { zip: 1, extra: true }, tags: ['ok', 2] });
    expect(validationError(error).error.fields).toEqual({
      'address.zip': 'Invalid input: expected string, received number',
      'address.extra': UNKNOWN_FIELD_MESSAGE,
      'tags.1': 'Invalid input: expected string, received number',
    });
  });

  it('uses a whole-input problem as the top-level message', () => {
    expect(validationError(zodError(PatientCreateSchema, null))).toEqual({
      error: { code: 'VALIDATION_ERROR', message: PATIENT_MESSAGES.body, fields: {} },
    });
    expect(validationError(zodError(PatientUpdateSchema, { version: 1 })).error.message).toBe(
      PATIENT_MESSAGES.noChanges,
    );
  });

  it('keeps the first whole-input message when there are several', () => {
    const schema = z
      .string()
      .refine(() => false, 'first')
      .refine(() => false, 'second');
    expect(validationError(zodError(schema, 'x')).error.message).toBe('first');
  });
});

describe('text helpers', () => {
  it('normalizeText applies NFC and trims', () => {
    expect(normalizeText('  José\n')).toBe('José');
  });

  it('codePointLength counts astral characters once', () => {
    expect(codePointLength('a\u{1d49c}b')).toBe(3);
    expect(codePointLength('')).toBe(0);
  });
});

describe('dates', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('todayInLatestZone is UTC+14 and rolls over at 10:00 UTC', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-31T09:59:59.999Z'));
    expect(todayInLatestZone()).toBe('2026-12-31');
    vi.setSystemTime(new Date('2026-12-31T10:00:00.000Z'));
    expect(todayInLatestZone()).toBe('2027-01-01');
  });

  it('todayInLocalZone follows the local calendar, rolling over at local midnight', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 5, 23, 59, 59, 999)); // 5 Jan 2026, local time
    expect(todayInLocalZone()).toBe('2026-01-05');
    vi.setSystemTime(new Date(2026, 0, 6, 0, 0, 0, 0));
    expect(todayInLocalZone()).toBe('2026-01-06');
    vi.setSystemTime(new Date(2026, 9, 31, 12));
    expect(todayInLocalZone()).toBe('2026-10-31');
  });

  it('todayInLatestZone is never earlier than the local date', () => {
    vi.useFakeTimers();
    for (let hour = 0; hour < 24; hour++) {
      vi.setSystemTime(new Date(2026, 5, 15, hour));
      expect(todayInLatestZone() >= todayInLocalZone()).toBe(true);
    }
  });
});
