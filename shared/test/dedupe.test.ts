import { describe, expect, it } from 'vitest';
import {
  addressKey,
  checkDuplicates,
  dedupeKey,
  matchKey,
  normalizeForMatch,
  type DedupeFields,
} from '../src/dedupe';

const jane: DedupeFields & { id: string; middleName: string | null } = {
  id: 'jane',
  firstName: 'Jane',
  middleName: 'Q',
  lastName: 'Smith',
  dateOfBirth: '1988-03-14',
  street1: '123 Main St',
  street2: 'Apt 4',
  city: 'Springfield',
  state: 'IL',
  zip: '62701',
};

const patient = (id: string, overrides: Partial<typeof jane> = {}) => ({
  ...jane,
  id,
  ...overrides,
});

describe('normalizeForMatch', () => {
  it.each([
    ['Jane', 'jane'],
    ['  JANE  ', 'jane'],
    ['123   Main\tSt', '123 main st'],
    ['José', 'josé'],
    ['', ''],
  ])('%j → %j', (input, expected) => {
    expect(normalizeForMatch(input)).toBe(expected);
  });

  it('treats null and undefined as empty', () => {
    expect(normalizeForMatch(null)).toBe('');
    expect(normalizeForMatch(undefined)).toBe('');
  });
});

describe('matchKey', () => {
  it('is first name + last name + date of birth, ignoring case and whitespace', () => {
    expect(matchKey({ firstName: ' JANE ', lastName: 'smith', dateOfBirth: '1988-03-14' })).toBe(
      matchKey(jane),
    );
  });

  it('ignores the middle name and the address', () => {
    expect(matchKey(patient('x', { middleName: 'Other', street1: '9 Elm St' }))).toBe(
      matchKey(jane),
    );
  });

  it.each([{ firstName: 'Janet' }, { lastName: 'Smyth' }, { dateOfBirth: '1988-03-15' }])(
    'changes with %j',
    (change) => {
      expect(matchKey(patient('x', change))).not.toBe(matchKey(jane));
    },
  );

  it('keeps fields apart, so a boundary shift does not collide', () => {
    expect(matchKey({ firstName: 'Ann', lastName: 'aLee', dateOfBirth: '2000-01-01' })).not.toBe(
      matchKey({ firstName: 'Anna', lastName: 'Lee', dateOfBirth: '2000-01-01' }),
    );
  });
});

describe('addressKey', () => {
  it('ignores case and whitespace', () => {
    expect(
      addressKey({
        street1: '123  MAIN st ',
        street2: ' apt 4',
        city: 'SPRINGFIELD',
        state: 'il',
        zip: '62701',
      }),
    ).toBe(addressKey(jane));
  });

  it('treats an empty street 2 the same as a missing one', () => {
    const base = { street1: '1 A St', city: 'X', state: 'IL', zip: '00001' };
    const keys = new Set([
      addressKey({ ...base }),
      addressKey({ ...base, street2: undefined }),
      addressKey({ ...base, street2: null }),
      addressKey({ ...base, street2: '' }),
      addressKey({ ...base, street2: '   ' }),
    ]);
    expect(keys.size).toBe(1);
  });

  it.each([
    { street1: '124 Main St' },
    { street2: 'Apt 5' },
    { street2: null },
    { city: 'Chicago' },
    { state: 'MO' },
    { zip: '62702' },
  ])('changes with %j', (change) => {
    expect(addressKey(patient('x', change))).not.toBe(addressKey(jane));
  });

  it('does not ignore punctuation', () => {
    expect(addressKey(patient('x', { street1: '123 Main St.' }))).not.toBe(addressKey(jane));
  });
});

describe('dedupeKey', () => {
  it('matches exactly when both the match key and the address match', () => {
    const sameish = patient('x', {
      firstName: 'JANE',
      middleName: 'Different',
      city: ' springfield ',
    });
    expect(dedupeKey(sameish)).toBe(dedupeKey(jane));
    expect(dedupeKey(patient('x', { zip: '62702' }))).not.toBe(dedupeKey(jane));
    expect(dedupeKey(patient('x', { firstName: 'John' }))).not.toBe(dedupeKey(jane));
  });

  it('is a stable, readable string', () => {
    expect(dedupeKey(jane)).toBe(
      '["jane","smith","1988-03-14","123 main st","apt 4","springfield","il","62701"]',
    );
    expect(dedupeKey({ ...jane, street2: null })).toBe(
      '["jane","smith","1988-03-14","123 main st","","springfield","il","62701"]',
    );
  });
});

describe('checkDuplicates', () => {
  it('finds nothing in an empty list', () => {
    expect(checkDuplicates(jane, [])).toEqual({ kind: 'none' });
  });

  it('finds nothing when no one shares the match key', () => {
    expect(
      checkDuplicates(jane, [
        patient('a', { firstName: 'John' }),
        patient('b', { dateOfBirth: '1990-01-01' }),
      ]),
    ).toEqual({
      kind: 'none',
    });
  });

  it('flags the same key and address as exact, even with a different middle name or letter case', () => {
    const existing = patient('a', {
      firstName: 'JANE',
      middleName: 'Other',
      street1: '123 MAIN ST',
    });
    expect(checkDuplicates(jane, [existing])).toEqual({ kind: 'exact', matches: [existing] });
  });

  it('flags the same key at a different address as possible, listing every match', () => {
    const a = patient('a', { street1: '9 Elm St' });
    const b = patient('b', { zip: '60601', city: 'Chicago' });
    expect(checkDuplicates(jane, [a, patient('c', { firstName: 'John' }), b])).toEqual({
      kind: 'possible',
      matches: [a, b],
    });
  });

  it('prefers an exact match over possible ones, and lists only the exact ones', () => {
    const possible = patient('a', { street1: '9 Elm St' });
    const exact = patient('b');
    expect(checkDuplicates(jane, [possible, exact])).toEqual({ kind: 'exact', matches: [exact] });
  });

  it('lets twins through: same last name, birthday and address, different first name', () => {
    expect(checkDuplicates(jane, [patient('twin', { firstName: 'Joan' })])).toEqual({
      kind: 'none',
    });
  });

  it('never matches the patient being edited', () => {
    const self = patient('jane');
    expect(checkDuplicates(jane, [self], 'jane')).toEqual({ kind: 'none' });
    const other = patient('other');
    expect(checkDuplicates(jane, [self, other], 'jane')).toEqual({
      kind: 'exact',
      matches: [other],
    });
  });
});
