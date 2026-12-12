import { describe, expect, it } from 'vitest';
import { PAGE_SIZES, PATIENT_STATUSES, SEARCH_MODES, SORTABLE_COLUMNS } from '../src/constants';
import { LIST_QUERY_MESSAGES, ListQuerySchema } from '../src/list-query';
import { MutationQuerySchema } from '../src/patient';
import { MESSAGES } from '../src/text';
import { CONTROL_CHARS, errorFor, fieldErrors } from './helpers';

const parse = (query: Record<string, unknown>) => ListQuerySchema.parse(query);
const errorOn = (param: string, value: unknown, extra: Record<string, unknown> = {}) =>
  errorFor(ListQuerySchema, { ...extra, [param]: value }, param);

const DEFAULTS = { searchMode: 'name', page: 1, pageSize: 25 };

describe('ListQuerySchema: defaults', () => {
  it('fills in searchMode, page and pageSize; no search, status or sort', () => {
    expect(parse({})).toEqual(DEFAULTS);
  });

  it('accepts every parameter together', () => {
    expect(
      parse({
        search: 'smi',
        searchMode: 'address',
        status: 'ACTIVE',
        sort: 'lastName',
        order: 'desc',
        page: '3',
        pageSize: '100',
      }),
    ).toEqual({
      search: 'smi',
      searchMode: 'address',
      status: 'ACTIVE',
      sort: 'lastName',
      order: 'desc',
      page: 3,
      pageSize: 100,
    });
  });
});

describe('ListQuerySchema: search', () => {
  it('trims search text', () => {
    expect(parse({ search: '  smith ' })).toEqual({ ...DEFAULTS, search: 'smith' });
  });

  it.each(['', '   ', '\t'])('treats %j as no search', (search) => {
    expect(parse({ search })).toEqual(DEFAULTS);
  });

  it('accepts 1 and 100 characters, rejects 101', () => {
    expect(parse({ search: 'a' }).search).toBe('a');
    expect(parse({ search: 'a'.repeat(100) }).search).toBe('a'.repeat(100));
    expect(errorOn('search', 'a'.repeat(101))).toBe(MESSAGES.tooLong(100));
  });

  it('keeps every printable character as literal text, including % and _', () => {
    for (const search of [
      '%',
      '_',
      '50%_off',
      "O'Brien",
      '<b>',
      '#4',
      '"quoted"',
      'a\\b',
      'José',
    ]) {
      expect(parse({ search }).search).toBe(search);
    }
  });

  it('rejects control characters', () => {
    for (const char of CONTROL_CHARS) {
      expect(errorOn('search', `a${char}b`), `U+${char.charCodeAt(0).toString(16)}`).toBe(
        MESSAGES.controlCharacters,
      );
    }
  });

  it.each([1, true, ['a', 'b'], { a: 'b' }, null])('rejects the non-string %j', (search) => {
    expect(errorOn('search', search)).toBe(search === null ? MESSAGES.required : MESSAGES.notText);
  });
});

describe('ListQuerySchema: allowlisted values', () => {
  it.each(SEARCH_MODES)('accepts searchMode=%s', (searchMode) => {
    expect(parse({ searchMode }).searchMode).toBe(searchMode);
  });

  it.each(['Name', 'NAME', 'names', 'all', 'firstName', ''])(
    'rejects searchMode=%j',
    (searchMode) => {
      expect(errorOn('searchMode', searchMode)).toBe(
        searchMode === '' ? MESSAGES.required : LIST_QUERY_MESSAGES.searchMode,
      );
    },
  );

  it.each(PATIENT_STATUSES)('accepts status=%s', (status) => {
    expect(parse({ status }).status).toBe(status);
  });

  it.each(['active', 'Active', 'DELETED', 'ACTIVE,CHURNED', '*'])('rejects status=%j', (status) => {
    expect(errorOn('status', status)).toBe(LIST_QUERY_MESSAGES.status);
  });

  it.each(SORTABLE_COLUMNS)('accepts sort=%s and defaults order to asc', (sort) => {
    expect(parse({ sort })).toEqual({ ...DEFAULTS, sort, order: 'asc' });
  });

  it.each([
    'id',
    'version',
    'deletedAt',
    'dedupeKey',
    'street2',
    'updatedAt',
    'lastname',
    'lastName desc',
    'lastName;DROP',
  ])('rejects sort=%j', (sort) => {
    expect(errorOn('sort', sort)).toBe(LIST_QUERY_MESSAGES.sort);
  });

  it.each(['asc', 'desc'])('accepts order=%s with a sort', (order) => {
    expect(parse({ sort: 'city', order }).order).toBe(order);
  });

  it.each(['ASC', 'Desc', 'ascending', '1', '-1'])('rejects order=%j', (order) => {
    expect(errorOn('order', order, { sort: 'city' })).toBe(LIST_QUERY_MESSAGES.order);
  });

  it('rejects order without sort (the default order has no direction to set)', () => {
    expect(errorOn('order', 'asc')).toBe(LIST_QUERY_MESSAGES.orderWithoutSort);
  });
});

describe('ListQuerySchema: pagination', () => {
  it.each([
    ['1', 1],
    ['2', 2],
    ['40', 40],
    [' 7 ', 7],
    ['9007199254740991', Number.MAX_SAFE_INTEGER],
  ])('accepts page=%j', (page, expected) => {
    expect(parse({ page }).page).toBe(expected);
  });

  it.each([
    '0',
    '-1',
    '01',
    '1.5',
    '1e3',
    '0x10',
    '+1',
    '1 2',
    'one',
    'Infinity',
    'NaN',
    '9007199254740992',
  ])('rejects page=%j', (page) => {
    expect(errorOn('page', page)).toBe(LIST_QUERY_MESSAGES.page);
  });

  it.each(PAGE_SIZES)('accepts pageSize=%i', (pageSize) => {
    expect(parse({ pageSize: String(pageSize) }).pageSize).toBe(pageSize);
  });

  it.each(['10', '24', '26', '200', '0', '-25', '25.0', '025', 'all'])(
    'rejects pageSize=%j',
    (pageSize) => {
      expect(errorOn('pageSize', pageSize)).toBe(LIST_QUERY_MESSAGES.pageSize);
    },
  );

  it.each(['page', 'pageSize'])('%s must be text, as in a URL', (param) => {
    expect(errorOn(param, 2)).toBe(MESSAGES.notText);
    expect(errorOn(param, ['1', '2'])).toBe(MESSAGES.notText);
    expect(errorOn(param, '')).toBe(MESSAGES.required);
  });
});

describe('ListQuerySchema: query shape', () => {
  it.each(['limit', 'offset', 'confirmDuplicate', 'sortBy', '__proto__x', 'Search'])(
    'rejects the unknown parameter %s',
    (key) => {
      expect(fieldErrors(ListQuerySchema, { [key]: '1' })).toEqual({ [key]: 'Unknown field' });
    },
  );

  it.each(['searchMode', 'status', 'sort', 'order'])(
    '%s rejects repeated values (arrays)',
    (param) => {
      expect(errorOn(param, ['a', 'b'], { sort: 'city' })).toBe(MESSAGES.notText);
    },
  );

  it.each([null, 'x', 1, ['search']])('rejects a %j query', (query) => {
    expect(ListQuerySchema.safeParse(query).error?.issues[0]?.message).toBe(
      LIST_QUERY_MESSAGES.query,
    );
  });
});

describe('MutationQuerySchema (POST and PATCH query)', () => {
  it('defaults confirmDuplicate to false', () => {
    expect(MutationQuerySchema.parse({})).toEqual({ confirmDuplicate: false });
  });

  it('accepts confirmDuplicate=true', () => {
    expect(MutationQuerySchema.parse({ confirmDuplicate: 'true' })).toEqual({
      confirmDuplicate: true,
    });
  });

  it.each(['false', 'TRUE', 'True', '1', 'yes', '', ' true', true, ['true', 'true']])(
    'rejects confirmDuplicate=%j',
    (value) => {
      expect(errorFor(MutationQuerySchema, { confirmDuplicate: value }, 'confirmDuplicate')).toBe(
        'Must be true',
      );
    },
  );

  it('rejects any other parameter', () => {
    expect(fieldErrors(MutationQuerySchema, { force: 'true' })).toEqual({ force: 'Unknown field' });
  });
});
