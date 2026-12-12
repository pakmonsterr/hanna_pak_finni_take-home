import { describe, expect, it } from 'vitest';
import {
  isDedupeKeyViolation,
  isEditConflict,
  translateWriteError,
  DuplicateKeyError,
  EditConflictError,
} from '../../src/db/errors';
import { formatUuid, isUuid } from '../../src/db/ids';
import { containsPattern, escapeLike } from '../../src/db/search';

describe('escapeLike', () => {
  it.each([
    ['plain', 'plain'],
    ['50%', '50\\%'],
    ['a_b', 'a\\_b'],
    ['\\', '\\\\'],
    ['\\%_', '\\\\\\%\\_'],
    ["O'Brien", "O'Brien"],
  ])('escapes %j', (input, expected) => {
    expect(escapeLike(input)).toBe(expected);
  });

  it('wraps a contains pattern', () => {
    expect(containsPattern('a%')).toBe('%a\\%%');
  });
});

describe('ids', () => {
  it('formats Data Connect hex IDs as dashed lowercase UUIDs', () => {
    expect(formatUuid('5B4DF543CEDA416AB3A014FB2DB8AF02')).toBe(
      '5b4df543-ceda-416a-b3a0-14fb2db8af02',
    );
    expect(formatUuid('5b4df543-ceda-416a-b3a0-14fb2db8af02')).toBe(
      '5b4df543-ceda-416a-b3a0-14fb2db8af02',
    );
  });

  it('rejects non-UUIDs', () => {
    expect(() => formatUuid('xyz')).toThrow('Not a UUID');
  });

  it.each([
    ['5b4df543-ceda-416a-b3a0-14fb2db8af02', true],
    ['5B4DF543-CEDA-416A-B3A0-14FB2DB8AF02', true],
    ['5b4df543ceda416ab3a014fb2db8af02', false],
    ['5b4df543-ceda-416a-b3a0-14fb2db8af0', false],
    ["' OR 1=1 --", false],
    ['', false],
  ])('isUuid(%j) is %s', (input, expected) => {
    expect(isUuid(input)).toBe(expected);
  });
});

describe('database errors', () => {
  const unique = new Error('violates SQL unique constraint: patient_dedupeKey_uidx (aborted)');
  const conflict = new Error('EDIT_CONFLICT (aborted)\n(rolled back) (aborted)');
  const other = new Error('violates SQL foreign key constraint: x (aborted)');

  it('recognizes the dedupeKey violation and the version check', () => {
    expect(isDedupeKeyViolation(unique)).toBe(true);
    expect(isDedupeKeyViolation(other)).toBe(false);
    expect(isEditConflict(conflict)).toBe(true);
    expect(isEditConflict('EDIT_CONFLICT')).toBe(true);
    expect(isEditConflict(other)).toBe(false);
  });

  it('translates known errors and rethrows others', () => {
    expect(() => translateWriteError(unique)).toThrow(DuplicateKeyError);
    expect(() => translateWriteError(conflict)).toThrow(EditConflictError);
    expect(() => translateWriteError(other)).toThrow(other);
  });
});
