import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIELD_MAX_LENGTH, PATIENT_STATUSES, STATE_CODES } from '../src/constants';
import { todayInLatestZone } from '../src/dates';
import { createPatientSchemas, PATIENT_MESSAGES, PatientCreateSchema } from '../src/patient';
import { MESSAGES } from '../src/text';
import {
  ADDRESS_TEXT_FIELDS,
  CONTROL_CHARS,
  errorFor,
  fieldErrors,
  NAME_FIELDS,
  omit,
  OPTIONAL_FIELDS,
  PRINTABLE_ASCII,
  REQUIRED_FIELDS,
  TEXT_FIELDS,
  validPatient,
} from './helpers';

const parse = (overrides: Record<string, unknown>) =>
  PatientCreateSchema.safeParse(validPatient(overrides));
const errorOn = (field: string, value: unknown) =>
  errorFor(PatientCreateSchema, validPatient({ [field]: value }), field);
const valueOf = (field: string, value: unknown) => {
  const result = parse({ [field]: value });
  expect(result.success, `${field}=${JSON.stringify(value)} should be valid`).toBe(true);
  return (result.data as Record<string, unknown>)[field];
};

describe('PatientCreateSchema: a valid patient', () => {
  it('accepts a full patient and returns it unchanged', () => {
    expect(PatientCreateSchema.parse(validPatient())).toEqual(validPatient());
  });

  it('accepts a patient without the optional fields and sets them to null', () => {
    const required = omit(validPatient(), 'middleName', 'street2');
    expect(PatientCreateSchema.parse(required)).toEqual({
      ...required,
      middleName: null,
      street2: null,
    });
  });
});

describe('PatientCreateSchema: required and optional fields', () => {
  it.each(REQUIRED_FIELDS)('%s is required (missing, null, empty, whitespace-only)', (field) => {
    const missing = omit(validPatient(), field);
    expect(errorFor(PatientCreateSchema, missing, field)).toBe(MESSAGES.required);
    expect(errorOn(field, null)).toBe(MESSAGES.required);
    expect(errorOn(field, '')).toBe(MESSAGES.required);
    expect(errorOn(field, '   ')).toBe(MESSAGES.required);
    expect(errorOn(field, ' \t\n ')).toBe(MESSAGES.required);
  });

  it.each(OPTIONAL_FIELDS)(
    '%s: missing, null, empty and whitespace-only all become null',
    (field) => {
      const missing = omit(validPatient(), field);
      expect((PatientCreateSchema.parse(missing) as Record<string, unknown>)[field]).toBeNull();
      expect(valueOf(field, null)).toBeNull();
      expect(valueOf(field, '')).toBeNull();
      expect(valueOf(field, '   ')).toBeNull();
    },
  );

  it('reports every invalid field at once', () => {
    expect(fieldErrors(PatientCreateSchema, {})).toEqual({
      firstName: MESSAGES.required,
      lastName: MESSAGES.required,
      dateOfBirth: MESSAGES.required,
      status: MESSAGES.required,
      street1: MESSAGES.required,
      city: MESSAGES.required,
      state: MESSAGES.required,
      zip: MESSAGES.required,
    });
  });
});

describe('PatientCreateSchema: request shape', () => {
  it.each([null, undefined, 'a string', 42, true, [], [validPatient()]])(
    'rejects a %j body',
    (body) => {
      const result = PatientCreateSchema.safeParse(body);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe(PATIENT_MESSAGES.body);
    },
  );

  it.each([
    'id',
    'version',
    'createdAt',
    'updatedAt',
    'deletedAt',
    'dedupeKey',
    'FirstName',
    'extra',
  ])('rejects the unknown field %s', (key) => {
    expect(fieldErrors(PatientCreateSchema, validPatient({ [key]: 'x' }))).toEqual({
      [key]: 'Unknown field',
    });
  });

  it.each(TEXT_FIELDS)('%s rejects every non-string type', (field) => {
    for (const value of [0, 1, -1, 1.5, true, false, [], ['x'], {}, { a: 'x' }]) {
      expect(errorOn(field, value), JSON.stringify(value)).toBe(MESSAGES.notText);
    }
  });
});

describe('PatientCreateSchema: trimming and Unicode normalization', () => {
  it.each(TEXT_FIELDS)('trims surrounding whitespace from %s', (field) => {
    const original = (validPatient() as Record<string, string>)[field];
    expect(valueOf(field, `  ${original}\t\n `)).toBe(original);
  });

  it('keeps inner whitespace as typed', () => {
    expect(valueOf('street1', '123  Main St')).toBe('123  Main St');
  });

  it('normalizes decomposed accents to NFC', () => {
    const decomposed = 'Jose\u0301';
    expect(decomposed).toHaveLength(5);
    expect(valueOf('firstName', decomposed)).toBe('José');
  });

  it('keeps combining marks that have no precomposed form', () => {
    expect(valueOf('firstName', 'Aq\u0307a')).toBe('Aq\u0307a');
  });

  it('rejects a combining mark that is not attached to a letter', () => {
    expect(errorOn('firstName', '\u0301Ann')).toBe(MESSAGES.nameCharacters);
    expect(errorOn('firstName', 'Ann \u0301')).toBe(MESSAGES.nameCharacters);
    expect(errorOn('street1', '12 \u0301Main')).toBe(MESSAGES.addressCharacters);
  });
});

describe('PatientCreateSchema: length limits', () => {
  const lengthCases = [
    ['firstName', FIELD_MAX_LENGTH.firstName],
    ['middleName', FIELD_MAX_LENGTH.middleName],
    ['lastName', FIELD_MAX_LENGTH.lastName],
    ['street1', FIELD_MAX_LENGTH.street1],
    ['street2', FIELD_MAX_LENGTH.street2],
    ['city', FIELD_MAX_LENGTH.city],
  ] as const;

  it.each(lengthCases)('%s: 1 and %i characters pass; max + 1 fails', (field, max) => {
    expect(valueOf(field, 'a')).toBe('a');
    expect(valueOf(field, 'a'.repeat(max))).toBe('a'.repeat(max));
    expect(errorOn(field, 'a'.repeat(max + 1))).toBe(MESSAGES.tooLong(max));
  });

  it('checks the length after trimming', () => {
    expect(valueOf('firstName', `  ${'a'.repeat(25)}  `)).toBe('a'.repeat(25));
  });

  it('counts code points, not UTF-16 units', () => {
    const scriptA = '\u{1d49c}'; // a letter outside the BMP: 2 UTF-16 units
    expect(scriptA.repeat(25)).toHaveLength(50);
    expect(valueOf('firstName', scriptA.repeat(25))).toBe(scriptA.repeat(25));
    expect(errorOn('firstName', scriptA.repeat(26))).toBe(MESSAGES.tooLong(25));
  });

  it('counts a decomposed accent once, after normalization', () => {
    expect(valueOf('firstName', 'e\u0301'.repeat(25))).toBe('é'.repeat(25));
  });

  it('reports the length before the characters', () => {
    expect(errorOn('firstName', '<'.repeat(26))).toBe(MESSAGES.tooLong(25));
  });
});

describe('PatientCreateSchema: name characters', () => {
  const nameAllowed = new Set([
    ...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ',
    ' ',
    '-',
    "'",
    '.',
  ]);

  it.each(NAME_FIELDS)(
    '%s: every printable ASCII character is allowed or rejected per the spec',
    (field) => {
      for (const char of PRINTABLE_ASCII) {
        const value = `An${char}na`;
        if (nameAllowed.has(char)) expect(valueOf(field, value)).toBe(value);
        else expect(errorOn(field, value), JSON.stringify(char)).toBe(MESSAGES.nameCharacters);
      }
    },
  );

  it.each(NAME_FIELDS)('%s: accepts accented and non-Latin letters', (field) => {
    for (const value of [
      'José',
      'Zoë',
      'Ñuñez',
      'Øyvind',
      'Strauß',
      'Łukasz',
      'Žofia',
      'Nguyễn',
      'Жанна',
      'Ελένη',
      'שרה',
      'فاطمة',
      '美咲',
      'ʻIolani',
    ]) {
      expect(valueOf(field, value)).toBe(value);
    }
  });

  it.each(NAME_FIELDS)('%s: accepts real-world punctuation in names', (field) => {
    for (const value of [
      "O'Brien",
      'Mary-Jane',
      'St. John',
      'J. R. R.',
      "D'Angelo-Smith",
      'van der Berg',
    ]) {
      expect(valueOf(field, value)).toBe(value);
    }
  });

  it.each(NAME_FIELDS)('%s: rejects disallowed non-ASCII characters', (field) => {
    for (const char of [
      '’',
      '–',
      '\u00a0',
      '\u200b',
      '\u202e',
      '²',
      '１',
      '＜',
      '😀',
      '·',
      '\u3000',
    ]) {
      expect(errorOn(field, `An${char}na`), JSON.stringify(char)).toBe(MESSAGES.nameCharacters);
    }
  });

  it.each(NAME_FIELDS)('%s: must contain at least one letter', (field) => {
    for (const value of ['-', '.', "'", '--', ". '-", '. .']) {
      expect(errorOn(field, value), value).toBe(MESSAGES.nameNeedsLetter);
    }
    expect(valueOf(field, 'A')).toBe('A');
    expect(valueOf(field, '-A-')).toBe('-A-');
  });
});

describe('PatientCreateSchema: address characters', () => {
  const addressAllowed = new Set([
    ...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
    ' ',
    '.',
    ',',
    '#',
    '-',
    "'",
    '/',
  ]);

  it.each(ADDRESS_TEXT_FIELDS)(
    '%s: every printable ASCII character is allowed or rejected per the spec',
    (field) => {
      for (const char of PRINTABLE_ASCII) {
        const value = `12${char}Main`;
        if (addressAllowed.has(char)) expect(valueOf(field, value)).toBe(value);
        else expect(errorOn(field, value), JSON.stringify(char)).toBe(MESSAGES.addressCharacters);
      }
    },
  );

  it.each(ADDRESS_TEXT_FIELDS)('%s: accepts real-world addresses', (field) => {
    for (const value of [
      '123 Main St.',
      'Apt #4B',
      '1/2 Elm Rd, Unit 3',
      "O'Hare Dr",
      "Coeur d'Alene",
      'Peñasco',
      'Wilkes-Barre',
      'PO Box 77',
    ]) {
      expect(valueOf(field, value)).toBe(value);
    }
  });

  it.each(ADDRESS_TEXT_FIELDS)('%s: rejects non-ASCII digits and other symbols', (field) => {
    for (const char of ['²', '١', '１', '’', '№', '\u00a0', '\u200b', '😀']) {
      expect(errorOn(field, `12${char}Main`), JSON.stringify(char)).toBe(
        MESSAGES.addressCharacters,
      );
    }
  });

  it.each(ADDRESS_TEXT_FIELDS)('%s: must contain at least one letter or number', (field) => {
    for (const value of ['#', '-', '.,', "'/'", '# - /']) {
      expect(errorOn(field, value), value).toBe(MESSAGES.addressNeedsLetterOrDigit);
    }
    expect(valueOf(field, '7')).toBe('7');
    expect(valueOf(field, 'B')).toBe('B');
  });
});

describe('PatientCreateSchema: control characters', () => {
  it.each([...NAME_FIELDS, ...ADDRESS_TEXT_FIELDS])(
    '%s rejects every control character inside the value',
    (field) => {
      for (const char of CONTROL_CHARS) {
        expect(errorOn(field, `Ab${char}cd`), `U+${char.charCodeAt(0).toString(16)}`).toBe(
          MESSAGES.controlCharacters,
        );
      }
    },
  );

  it.each(['dateOfBirth', 'status', 'state', 'zip'])(
    '%s rejects control characters inside the value',
    (field) => {
      const original = (validPatient() as Record<string, string>)[field] as string;
      for (const char of CONTROL_CHARS) {
        const value = original.slice(0, 1) + char + original.slice(1);
        expect(errorOn(field, value), `U+${char.charCodeAt(0).toString(16)}`).toBeDefined();
      }
    },
  );

  it('trims surrounding whitespace control characters but rejects NUL at the edge', () => {
    expect(valueOf('firstName', '\tAnn\r\n')).toBe('Ann');
    expect(errorOn('firstName', 'Ann\u0000')).toBe(MESSAGES.controlCharacters);
  });
});

describe('PatientCreateSchema: status', () => {
  it.each(PATIENT_STATUSES)('accepts %s', (status) => {
    expect(valueOf('status', status)).toBe(status);
  });

  it.each(['active', 'Active', 'INQUIRYX', 'DELETED', 'ACTIVE,CHURNED', 'ACT IVE', '0'])(
    'rejects %j',
    (status) => {
      expect(errorOn('status', status)).toBe(PATIENT_MESSAGES.status);
    },
  );
});

describe('PatientCreateSchema: state', () => {
  it('allows exactly the 50 states, DC and five territories', () => {
    expect(STATE_CODES).toHaveLength(56);
    expect(new Set(STATE_CODES).size).toBe(56);
    expect(STATE_CODES).toEqual(expect.arrayContaining(['DC', 'PR', 'GU', 'VI', 'AS', 'MP']));
  });

  it.each(STATE_CODES)('accepts %s', (state) => {
    expect(valueOf('state', state)).toBe(state);
  });

  it.each([
    'ma',
    'Ma',
    'mA',
    'XX',
    'USA',
    'M',
    'MAS',
    'UM',
    'FM',
    'MH',
    'PW',
    'AA',
    'AE',
    'AP',
    'M A',
    'Massachusetts',
    '01',
  ])('rejects %j', (state) => {
    expect(errorOn('state', state)).toBe(PATIENT_MESSAGES.state);
  });
});

describe('PatientCreateSchema: ZIP', () => {
  it.each(['12345', '00000', '99999', '02134', '00501'])(
    'accepts %s and keeps leading zeros',
    (zip) => {
      expect(valueOf('zip', zip)).toBe(zip);
    },
  );

  it.each([
    '1234',
    '123456',
    '0213',
    '1234a',
    'abcde',
    '12 345',
    '12345-6789',
    '-1234',
    '+1234',
    '1234.',
    '１２３４５',
    '١٢٣٤٥',
  ])('rejects %j', (zip) => {
    expect(errorOn('zip', zip)).toBe(PATIENT_MESSAGES.zip);
  });

  it('rejects a number, even a valid-looking one', () => {
    expect(errorOn('zip', 12345)).toBe(MESSAGES.notText);
    expect(errorOn('zip', 2134)).toBe(MESSAGES.notText);
  });
});

describe('PatientCreateSchema: date of birth', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // 15 Jun 2026 at 09:00 UTC: still 15 Jun in UTC+14 (it's 23:00 there).
    vi.setSystemTime(new Date('2026-06-15T09:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('accepts 1900-01-01, rejects 1899-12-31', () => {
    expect(valueOf('dateOfBirth', '1900-01-01')).toBe('1900-01-01');
    expect(errorOn('dateOfBirth', '1899-12-31')).toBe(PATIENT_MESSAGES.dateTooEarly);
    expect(errorOn('dateOfBirth', '0001-01-01')).toBe(PATIENT_MESSAGES.dateTooEarly);
  });

  it('accepts today, rejects tomorrow (fixed clock)', () => {
    expect(todayInLatestZone()).toBe('2026-06-15');
    expect(valueOf('dateOfBirth', '2026-06-15')).toBe('2026-06-15');
    expect(errorOn('dateOfBirth', '2026-06-16')).toBe(PATIENT_MESSAGES.dateInFuture);
    expect(errorOn('dateOfBirth', '9999-12-31')).toBe(PATIENT_MESSAGES.dateInFuture);
  });

  it('reads "today" at validation time, not when the module loaded', () => {
    expect(errorOn('dateOfBirth', '2026-06-16')).toBe(PATIENT_MESSAGES.dateInFuture);
    vi.setSystemTime(new Date('2026-06-15T10:00:00Z')); // midnight 16 Jun in UTC+14
    expect(valueOf('dateOfBirth', '2026-06-16')).toBe('2026-06-16');
    expect(errorOn('dateOfBirth', '2026-06-17')).toBe(PATIENT_MESSAGES.dateInFuture);
  });

  it('uses whatever "today" a custom schema is given', () => {
    let today = '2000-01-01';
    const { PatientCreateSchema: schema } = createPatientSchemas(() => today);
    expect(
      errorFor(schema, validPatient({ dateOfBirth: '2000-01-01' }), 'dateOfBirth'),
    ).toBeUndefined();
    expect(errorFor(schema, validPatient({ dateOfBirth: '2000-01-02' }), 'dateOfBirth')).toBe(
      PATIENT_MESSAGES.dateInFuture,
    );
    today = '2000-01-02';
    expect(
      errorFor(schema, validPatient({ dateOfBirth: '2000-01-02' }), 'dateOfBirth'),
    ).toBeUndefined();
  });

  it.each(['2024-02-29', '2000-02-29', '1904-02-29', '1999-12-31', '1988-03-14'])(
    'accepts the real date %s',
    (date) => {
      expect(valueOf('dateOfBirth', date)).toBe(date);
    },
  );

  it.each([
    '2023-02-29',
    '1900-02-29',
    '2023-04-31',
    '2023-13-01',
    '2023-00-10',
    '2023-01-00',
    '2023-01-32',
    '2023-1-01',
    '2023-01-1',
    '23-01-01',
    '02/03/1990',
    '03-14-1988',
    '14-Mar-1988',
    '1988/03/14',
    '19880314',
    '1988-03-14T00:00:00Z',
    '1988-03-14T00:00:00',
    '1988-03-14 00:00',
    '+01988-03-14',
    'today',
  ])('rejects %j as not a calendar date', (date) => {
    expect(errorOn('dateOfBirth', date)).toBe(PATIENT_MESSAGES.dateFormat);
  });

  it('rejects timestamps and Date objects', () => {
    expect(errorOn('dateOfBirth', 574300800000)).toBe(MESSAGES.notText);
    expect(errorOn('dateOfBirth', new Date('1988-03-14'))).toBe(MESSAGES.notText);
  });
});
