/**
 * Parses what a provider types into the date of birth input (spec: Forms). Accepts the
 * display format `DD-MMM-YYYY` (e.g. `14-Mar-1988`, any letter case, one- or two-digit day)
 * and `YYYY-MM-DD`. Returns the calendar date as `YYYY-MM-DD`, or `null` if the text isn't
 * a real date. Range checks (1900 through today) are left to the input and the schema.
 */
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DISPLAY = /^(\d{1,2})-([a-z]{3})-(\d{4})$/i;
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (n: number) => String(n).padStart(2, '0');

function calendarDate(year: number, month: number, day: number): string | null {
  // Date.UTC rolls impossible dates over (31-Feb → 03-Mar), so check it round-trips.
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1) return null;
  if (date.getUTCDate() !== day) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function parseDateInput(text: string): string | null {
  const value = text.trim();
  const display = DISPLAY.exec(value);
  if (display) {
    const [, day, monthName, year] = display;
    const month = MONTHS.indexOf(monthName!.toLowerCase()) + 1;
    if (month === 0) return null;
    return calendarDate(Number(year), month, Number(day));
  }
  const iso = ISO.exec(value);
  if (iso) {
    const [, year, month, day] = iso;
    return calendarDate(Number(year), Number(month), Number(day));
  }
  return null;
}
