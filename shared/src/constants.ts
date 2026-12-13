/**
 * Fixed values shared by the API and the web app. The spec's validation rules
 * and list parameters are the source of these values.
 */

/** Patient statuses, in the order the UI lists them. */
export const PATIENT_STATUSES = ['INQUIRY', 'ONBOARDING', 'ACTIVE', 'CHURNED'] as const;
export type PatientStatus = (typeof PATIENT_STATUSES)[number];

/**
 * The patient fields whose edits are logged as field changes (D-051), in form
 * order. Status changes are logged separately, as status history.
 */
export const HISTORY_FIELDS = [
  'firstName',
  'middleName',
  'lastName',
  'dateOfBirth',
  'street1',
  'street2',
  'city',
  'state',
  'zip',
] as const;
export type HistoryField = (typeof HISTORY_FIELDS)[number];

/** The 50 states, then DC, then the territories PR, GU, VI, AS and MP. */
// prettier-ignore
export const STATE_CODES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
  'DC',
  'PR', 'GU', 'VI', 'AS', 'MP',
] as const;
export type StateCode = (typeof STATE_CODES)[number];

/** Field length limits, counted in Unicode code points after trimming. */
export const FIELD_MAX_LENGTH = {
  firstName: 25,
  middleName: 25,
  lastName: 25,
  street1: 100,
  street2: 100,
  city: 50,
} as const;

export const ZIP_LENGTH = 5;

/** The earliest allowed date of birth. The latest is "today" (see `dates.ts`). */
export const MIN_DATE_OF_BIRTH = '1900-01-01';

/** Table page sizes. The first is the default. */
export const PAGE_SIZES = [25, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZES)[number];
export const DEFAULT_PAGE_SIZE: PageSize = 25;

/** Columns the list can be sorted by, in table column order. */
export const SORTABLE_COLUMNS = [
  'status',
  'lastName',
  'firstName',
  'middleName',
  'dateOfBirth',
  'street1',
  'city',
  'state',
  'zip',
  'createdAt',
] as const;
export type SortableColumn = (typeof SORTABLE_COLUMNS)[number];

export const SORT_ORDERS = ['asc', 'desc'] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export const SEARCH_MODES = ['name', 'address'] as const;
export type SearchMode = (typeof SEARCH_MODES)[number];

/** Search text cap in code points. */
export const SEARCH_MAX_LENGTH = 100;
