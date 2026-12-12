/**
 * Calendar-date helpers. Dates of birth are `YYYY-MM-DD` strings with no time
 * or time zone, so they are compared as strings (which sorts correctly for
 * that format) and never turned into `Date` objects.
 */

/** Returns today's calendar date as `YYYY-MM-DD`. Called at validation time. */
export type TodayFn = () => string;

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** Today in the runtime's local time zone. The web form uses this. */
export const todayInLocalZone: TodayFn = () => {
  const now = new Date();
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

/** The furthest-ahead UTC offset in use anywhere (UTC+14, Line Islands). */
const LATEST_UTC_OFFSET_MS = 14 * 60 * 60 * 1000;

/**
 * Today in the latest time zone on Earth (UTC+14). The API uses this, so a
 * provider's real local "today" is never rejected, wherever they are, e.g. in
 * Guam or the Northern Mariana Islands (UTC+10), which are ahead of the API's
 * UTC clock for part of each day.
 */
export const todayInLatestZone: TodayFn = () =>
  new Date(Date.now() + LATEST_UTC_OFFSET_MS).toISOString().slice(0, 10);
