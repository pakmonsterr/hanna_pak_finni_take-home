import { describe, expect, it } from 'vitest';
import { ListQuerySchema } from '../src/list-query';
import { PatientCreateSchema, PatientUpdateSchema } from '../src/patient';
import { MESSAGES } from '../src/text';
import { errorFor, fieldErrors, NAME_FIELDS, TEXT_FIELDS, validPatient } from './helpers';
import {
  EXTRA_FIELDS,
  LITERAL_NAME_TEXT,
  REJECTED_TEXT,
  SEARCH_LITERAL,
  SEARCH_REJECTED,
  WRONG_TYPES,
} from './payloads';

const label = (value: unknown) => JSON.stringify(value).slice(0, 60);

describe('injection payloads: patient bodies', () => {
  it.each(TEXT_FIELDS)('create rejects every hostile string in %s', (field) => {
    for (const payload of REJECTED_TEXT) {
      expect(
        errorFor(PatientCreateSchema, validPatient({ [field]: payload }), field),
        label(payload),
      ).toBeDefined();
    }
  });

  it.each(TEXT_FIELDS)('update rejects every hostile string in %s', (field) => {
    for (const payload of REJECTED_TEXT) {
      expect(
        errorFor(PatientUpdateSchema, { version: 1, [field]: payload }, field),
        label(payload),
      ).toBeDefined();
    }
  });

  it.each(TEXT_FIELDS)('rejects every wrong type in %s', (field) => {
    for (const value of WRONG_TYPES) {
      expect(
        errorFor(PatientCreateSchema, validPatient({ [field]: value }), field),
        label(value),
      ).toBe(MESSAGES.notText);
    }
  });

  it('rejects every extra field, on create and on update', () => {
    for (const extra of EXTRA_FIELDS) {
      const [key] = Object.keys(extra);
      expect(key).toBeDefined();
      expect(
        fieldErrors(PatientCreateSchema, { ...validPatient(), ...extra }),
        label(extra),
      ).toEqual({ [key as string]: 'Unknown field' });
      expect(
        fieldErrors(PatientUpdateSchema, { version: 1, city: 'X', ...extra }),
        label(extra),
      ).toEqual({
        [key as string]: 'Unknown field',
      });
    }
  });

  it('does not pollute Object.prototype', () => {
    for (const extra of EXTRA_FIELDS)
      PatientCreateSchema.safeParse({ ...validPatient(), ...extra });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it.each(NAME_FIELDS)('%s stores SQL-shaped but valid names as literal text', (field) => {
    for (const value of LITERAL_NAME_TEXT) {
      const result = PatientCreateSchema.safeParse(validPatient({ [field]: value }));
      expect(result.success, value).toBe(true);
      expect((result.data as Record<string, unknown>)[field]).toBe(value);
    }
  });
});

describe('injection payloads: list query', () => {
  it('accepts hostile search text as literal text, unchanged', () => {
    for (const search of SEARCH_LITERAL) {
      const result = ListQuerySchema.safeParse({ search });
      expect(result.success, label(search)).toBe(true);
      expect(result.data?.search).toBe(search.trim());
    }
  });

  it('rejects control characters and oversized search text', () => {
    for (const search of SEARCH_REJECTED) {
      expect(errorFor(ListQuerySchema, { search }, 'search'), label(search)).toBeDefined();
    }
  });

  it.each(['searchMode', 'status', 'sort', 'order', 'page', 'pageSize'])(
    'rejects every hostile string in %s',
    (param) => {
      for (const value of [...REJECTED_TEXT, ...SEARCH_LITERAL]) {
        expect(
          errorFor(ListQuerySchema, { sort: 'city', [param]: value }, param),
          label(value),
        ).toBeDefined();
      }
    },
  );

  it.each(['search', 'searchMode', 'status', 'sort', 'order', 'page', 'pageSize'])(
    'rejects every wrong type in %s',
    (param) => {
      for (const value of WRONG_TYPES) {
        expect(
          errorFor(ListQuerySchema, { sort: 'city', [param]: value }, param),
          label(value),
        ).toBe(MESSAGES.notText);
      }
    },
  );
});
