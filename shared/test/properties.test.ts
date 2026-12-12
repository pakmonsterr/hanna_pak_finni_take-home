/**
 * Property-based tests (fast-check): thousands of generated inputs per
 * invariant (spec: Security tests).
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { FIELD_MAX_LENGTH, PAGE_SIZES, PATIENT_STATUSES, STATE_CODES } from '../src/constants';
import { addressKey, dedupeKey, matchKey } from '../src/dedupe';
import { validationError } from '../src/errors';
import { ListQuerySchema } from '../src/list-query';
import { createPatientSchemas, PatientUpdateSchema } from '../src/patient';
import { codePointLength } from '../src/text';
import { TEXT_FIELDS, validPatient } from './helpers';

const RUNS = { numRuns: 2_000 };
const TODAY = '2026-06-15';
const { PatientCreateSchema } = createPatientSchemas(() => TODAY);

// --- Generators for valid values -------------------------------------------

const LETTERS = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZéñøßŁЖΩ美ʻ'];
const letter = fc.constantFrom(...LETTERS);
const nameChar = fc.oneof(
  { weight: 6, arbitrary: letter },
  { weight: 1, arbitrary: fc.constantFrom(' ', '-', "'", '.') },
);
const addressChar = fc.oneof(
  { weight: 4, arbitrary: letter },
  { weight: 3, arbitrary: fc.constantFrom(...'0123456789') },
  { weight: 2, arbitrary: fc.constantFrom(' ', '.', ',', '#', '-', "'", '/') },
);

/** Valid text: one required letter (or letter/digit) plus allowed characters, within `max`. */
const validText = (char: fc.Arbitrary<string>, anchor: fc.Arbitrary<string>, max: number) =>
  fc
    .tuple(fc.array(char, { maxLength: max - 1 }), anchor, fc.nat())
    .map(([chars, required, at]) => {
      chars.splice(at % (chars.length + 1), 0, required);
      return chars.join('');
    });

const name = (max: number) => validText(nameChar, letter, max);
const address = (max: number) =>
  validText(addressChar, fc.oneof(letter, fc.constantFrom(...'0123456789')), max);
const optional = (arb: fc.Arbitrary<string>) =>
  fc.option(fc.oneof(arb, fc.constant(''), fc.constant('  ')), { nil: null });

const dateOfBirth = fc
  .date({
    min: new Date('1900-01-01T00:00:00Z'),
    max: new Date(`${TODAY}T00:00:00Z`),
    noInvalidDate: true,
  })
  .map((d) => d.toISOString().slice(0, 10));

/** Surrounding whitespace that trimming removes. */
const padding = fc.constantFrom('', ' ', '  ', '\t', '\n ', ' \r\n');
const padded = (arb: fc.Arbitrary<string>) =>
  fc.tuple(padding, arb, padding).map(([a, v, b]) => a + v + b);

const validPatientArb = fc.record({
  firstName: padded(name(FIELD_MAX_LENGTH.firstName)),
  middleName: optional(name(FIELD_MAX_LENGTH.middleName)),
  lastName: padded(name(FIELD_MAX_LENGTH.lastName)),
  dateOfBirth,
  status: fc.constantFrom(...PATIENT_STATUSES),
  street1: padded(address(FIELD_MAX_LENGTH.street1)),
  street2: optional(address(FIELD_MAX_LENGTH.street2)),
  city: padded(address(FIELD_MAX_LENGTH.city)),
  state: fc.constantFrom(...STATE_CODES),
  zip: fc.stringMatching(/^[0-9]{5}$/),
});

/** Any string at all, including astral characters, control characters and lone surrogates. */
const anyString = fc.oneof(
  fc.string({ unit: 'binary', maxLength: 120 }),
  fc.string({ unit: 'grapheme', maxLength: 40 }),
  fc.string({
    unit: fc.constantFrom('<', '>', 'a', ' ', '\u0000', "'", '%', '_', '́', '1'),
    maxLength: 30,
  }),
);

// --- Properties -------------------------------------------------------------

describe('properties: valid patients', () => {
  it('every valid patient is accepted', () => {
    fc.assert(
      fc.property(validPatientArb, (patient) => {
        expect(PatientCreateSchema.safeParse(patient).success).toBe(true);
      }),
      RUNS,
    );
  });

  it('parsing is idempotent: the output parses to itself', () => {
    fc.assert(
      fc.property(validPatientArb, (patient) => {
        const once = PatientCreateSchema.parse(patient);
        expect(PatientCreateSchema.parse(once)).toEqual(once);
      }),
      RUNS,
    );
  });

  it('accepted text is trimmed, NFC-normalized and within its limit', () => {
    fc.assert(
      fc.property(validPatientArb, (patient) => {
        const out = PatientCreateSchema.parse(patient) as Record<string, string | null>;
        for (const [field, value] of Object.entries(out)) {
          if (value === null) continue;
          expect(value).toBe(value.trim());
          expect(value).toBe(value.normalize('NFC'));
          expect(value).not.toBe('');
          const max = (FIELD_MAX_LENGTH as Record<string, number>)[field];
          if (max !== undefined) expect(codePointLength(value)).toBeLessThanOrEqual(max);
        }
      }),
      RUNS,
    );
  });

  it('a valid patient is also a valid full update', () => {
    fc.assert(
      fc.property(validPatientArb, fc.integer({ min: 1, max: 1_000_000 }), (patient, version) => {
        expect(PatientUpdateSchema.safeParse({ ...patient, version }).success).toBe(true);
      }),
      { numRuns: 500 },
    );
  });
});

describe('properties: hostile input', () => {
  it.each(TEXT_FIELDS)('no accepted %s ever contains < or > or a control character', (field) => {
    fc.assert(
      fc.property(anyString, (value) => {
        const result = PatientCreateSchema.safeParse(validPatient({ [field]: value }));
        if (!result.success) return;
        const out = (result.data as Record<string, unknown>)[field];
        if (typeof out === 'string') expect(out).not.toMatch(/[<>\p{Cc}]/u);
      }),
      RUNS,
    );
  });

  it('a body of arbitrary JSON never throws and is either valid or a VALIDATION_ERROR', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (body) => {
        const result = PatientCreateSchema.safeParse(body);
        if (!result.success)
          expect(validationError(result.error).error.code).toBe('VALIDATION_ERROR');
      }),
      RUNS,
    );
  });

  it('a patient with arbitrary values in every field never throws, and nothing accepted contains < or >', () => {
    const anyValue = fc.oneof(anyString, fc.jsonValue());
    fc.assert(
      fc.property(fc.record(Object.fromEntries(TEXT_FIELDS.map((f) => [f, anyValue]))), (body) => {
        const result = PatientCreateSchema.safeParse(body);
        if (result.success) expect(JSON.stringify(result.data)).not.toMatch(/[<>]/);
        else
          expect(
            Object.keys(validationError(result.error).error.fields ?? {}).length,
          ).toBeGreaterThan(0);
      }),
      RUNS,
    );
  });

  it('any query of strings and arrays never throws, and accepted pages are in range', () => {
    const queryValue = fc.oneof(
      anyString,
      fc.array(anyString, { maxLength: 3 }),
      fc.constantFrom('1', '25', '50', '100'),
    );
    const keys = fc.constantFrom(
      'search',
      'searchMode',
      'status',
      'sort',
      'order',
      'page',
      'pageSize',
      'other',
    );
    fc.assert(
      fc.property(fc.dictionary(keys, queryValue), (query) => {
        const result = ListQuerySchema.safeParse(query);
        if (!result.success) return;
        expect(Number.isSafeInteger(result.data.page) && result.data.page >= 1).toBe(true);
        expect(PAGE_SIZES).toContain(result.data.pageSize);
        if (result.data.search !== undefined)
          expect(codePointLength(result.data.search)).toBeLessThanOrEqual(100);
      }),
      RUNS,
    );
  });
});

describe('properties: duplicate keys', () => {
  /** Changes letter case and whitespace only: what the duplicate check ignores. */
  const disguise = (value: string, flips: boolean[]) =>
    ` ${[...value]
      .map((c, i) => (flips[i % flips.length] ? c.toUpperCase() : c.toLowerCase()))
      .join('')
      .replace(/ /g, '  ')} `;

  it('case and whitespace never change the keys', () => {
    fc.assert(
      fc.property(
        validPatientArb,
        fc.array(fc.boolean(), { minLength: 1, maxLength: 8 }),
        (raw, flips) => {
          const patient = PatientCreateSchema.parse(raw);
          const disguised = {
            ...patient,
            firstName: disguise(patient.firstName, flips),
            lastName: disguise(patient.lastName, flips),
            street1: disguise(patient.street1, flips),
            street2: patient.street2 === null ? null : disguise(patient.street2, flips),
            city: disguise(patient.city, flips),
          };
          expect(matchKey(disguised)).toBe(matchKey(patient));
          expect(dedupeKey(disguised)).toBe(dedupeKey(patient));
        },
      ),
      RUNS,
    );
  });

  it('dedupeKey matches exactly when both matchKey and addressKey match', () => {
    // A small alphabet makes collisions between the two patients likely.
    const small = fc.record({
      firstName: fc.constantFrom('Ann', 'ann ', 'Bo'),
      lastName: fc.constantFrom('Lee', 'LEE', 'Li'),
      dateOfBirth: fc.constantFrom('2000-01-01', '2000-01-02'),
      street1: fc.constantFrom('1 A St', '1  a st', '2 B St'),
      street2: fc.constantFrom(null, '', 'Apt 1'),
      city: fc.constantFrom('X', 'x', 'Y'),
      state: fc.constantFrom('IL', 'il'),
      zip: fc.constantFrom('00001', '00002'),
    });
    fc.assert(
      fc.property(small, small, (a, b) => {
        const same = matchKey(a) === matchKey(b) && addressKey(a) === addressKey(b);
        expect(dedupeKey(a) === dedupeKey(b)).toBe(same);
      }),
      RUNS,
    );
  });
});
