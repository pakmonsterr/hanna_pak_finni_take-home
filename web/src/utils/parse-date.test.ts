import { describe, expect, it } from 'vitest';
import { parseDateInput } from './parse-date';

describe('parseDateInput', () => {
  it('reads DD-MMM-YYYY in any letter case, and YYYY-MM-DD', () => {
    expect(parseDateInput('14-Mar-1988')).toBe('1988-03-14');
    expect(parseDateInput(' 4-mar-1988 ')).toBe('1988-03-04');
    expect(parseDateInput('01-JAN-1900')).toBe('1900-01-01');
    expect(parseDateInput('1988-03-14')).toBe('1988-03-14');
  });

  it('rejects impossible dates and other text', () => {
    expect(parseDateInput('31-Feb-2000')).toBeNull();
    expect(parseDateInput('29-Feb-2023')).toBeNull();
    expect(parseDateInput('29-Feb-2024')).toBe('2024-02-29');
    expect(parseDateInput('14-Foo-1988')).toBeNull();
    expect(parseDateInput('2023-13-01')).toBeNull();
    expect(parseDateInput('14/03/1988')).toBeNull();
    expect(parseDateInput('14-Mar-88')).toBeNull();
  });
});
