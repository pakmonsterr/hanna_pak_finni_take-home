/** Date display (spec: Display): every date is shown as `DD-MMM-YYYY`, e.g. `14-Mar-1988`. */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Formats a calendar date (`YYYY-MM-DD`, e.g. a date of birth) or an ISO timestamp (e.g.
 * `createdAt`). A calendar date is read straight from its text, so it's never shifted by
 * time zone. A timestamp is shown as the date it falls on in the viewer's time zone.
 */
export function formatDate(value: string): string {
  const match = CALENDAR_DATE.exec(value);
  if (match) {
    const [, year, month, day] = match;
    return `${day}-${MONTHS[Number(month) - 1]}-${year}`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${pad(date.getDate())}-${MONTHS[date.getMonth()]}-${date.getFullYear()}`;
}
