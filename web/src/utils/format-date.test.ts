import { describe, expect, it } from 'vitest';
import { formatDate } from './format-date';

describe('formatDate', () => {
  it('formats calendar dates as DD-MMM-YYYY', () => {
    expect(formatDate('1988-03-14')).toBe('14-Mar-1988');
    expect(formatDate('1900-01-01')).toBe('01-Jan-1900');
    expect(formatDate('2024-12-31')).toBe('31-Dec-2024');
  });

  it('never shifts a calendar date by time zone', () => {
    // Parsing '2000-01-01' with Date would give Dec 31 west of UTC.
    expect(formatDate('2000-01-01')).toBe('01-Jan-2000');
  });

  it('shows a timestamp as its date in the local time zone', () => {
    const local = new Date(2026, 11, 12, 23, 30); // 12 Dec 2026, 23:30 local
    expect(formatDate(local.toISOString())).toBe('12-Dec-2026');
  });

  it('returns unparseable text unchanged', () => {
    expect(formatDate('not a date')).toBe('not a date');
  });
});
