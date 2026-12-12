/**
 * `GET /patients` query string (spec: List parameters, Input security).
 *
 * Express hands query values over as strings (or arrays and objects for
 * repeated or bracketed keys), so every parameter must be a single string and
 * is checked against an allowlist. Unknown parameters are rejected.
 */
import { z } from 'zod';
import {
  DEFAULT_PAGE_SIZE,
  PAGE_SIZES,
  PATIENT_STATUSES,
  SEARCH_MAX_LENGTH,
  SEARCH_MODES,
  SORT_ORDERS,
  SORTABLE_COLUMNS,
  type PageSize,
} from './constants';
import { requiredEnum, requiredText, text } from './fields';
import { searchProblem } from './text';

export const LIST_QUERY_MESSAGES = {
  query: 'Query must be an object of parameters',
  searchMode: `Must be one of ${SEARCH_MODES.join(', ')}`,
  status: `Must be one of ${PATIENT_STATUSES.join(', ')}`,
  sort: `Must be one of ${SORTABLE_COLUMNS.join(', ')}`,
  order: `Must be one of ${SORT_ORDERS.join(', ')}`,
  orderWithoutSort: 'Only allowed together with sort',
  page: 'Must be a positive whole number',
  pageSize: `Must be one of ${PAGE_SIZES.join(', ')}`,
} as const;

const POSITIVE_INTEGER = /^[1-9][0-9]*$/;
const PAGE_SIZE_TEXT = PAGE_SIZES.map(String);

/** A positive integer sent as text, e.g. `"3"`. No signs, decimals or leading zeros. */
const page = requiredText((v) =>
  POSITIVE_INTEGER.test(v) && Number.isSafeInteger(Number(v))
    ? undefined
    : LIST_QUERY_MESSAGES.page,
).transform(Number);

const pageSize = requiredText((v) =>
  PAGE_SIZE_TEXT.includes(v) ? undefined : LIST_QUERY_MESSAGES.pageSize,
).transform((v) => Number(v) as PageSize);

/** Search text is literal; an empty or whitespace-only search means no search. */
const search = text()
  .superRefine((value, ctx) => {
    const message = searchProblem(value, SEARCH_MAX_LENGTH);
    if (message !== undefined) ctx.addIssue({ code: 'custom', message, input: value });
  })
  .transform((value) => (value === '' ? undefined : value));

export const ListQuerySchema = z
  .strictObject(
    {
      search: search.optional(),
      searchMode: requiredEnum(SEARCH_MODES, LIST_QUERY_MESSAGES.searchMode).default('name'),
      status: requiredEnum(PATIENT_STATUSES, LIST_QUERY_MESSAGES.status).optional(),
      sort: requiredEnum(SORTABLE_COLUMNS, LIST_QUERY_MESSAGES.sort).optional(),
      order: requiredEnum(SORT_ORDERS, LIST_QUERY_MESSAGES.order).optional(),
      page: page.default(1),
      pageSize: pageSize.default(DEFAULT_PAGE_SIZE),
    },
    { error: LIST_QUERY_MESSAGES.query },
  )
  .superRefine((query, ctx) => {
    // With no sort the list uses its default order (newest first), so an
    // order on its own has nothing to apply to.
    if (query.order !== undefined && query.sort === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['order'],
        message: LIST_QUERY_MESSAGES.orderWithoutSort,
      });
    }
  })
  .transform(({ search: searchText, order, sort, ...rest }) => ({
    ...rest,
    ...(searchText === undefined ? {} : { search: searchText }),
    // `order` defaults to `asc` when `sort` is set.
    ...(sort === undefined ? {} : { sort, order: order ?? 'asc' }),
  }));

export type ListQueryInput = z.input<typeof ListQuerySchema>;
export type ListQuery = z.output<typeof ListQuerySchema>;
