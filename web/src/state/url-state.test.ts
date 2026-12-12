import { describe, expect, it } from 'vitest';
import { applyUpdate, DEFAULT_LIST_QUERY, formatListQuery, parseListQuery } from './url-state';

describe('table state in the URL', () => {
  it('defaults to the first page of 25, newest first, name search', () => {
    expect(parseListQuery('')).toEqual({ searchMode: 'name', page: 1, pageSize: 25 });
  });

  it('round-trips every parameter', () => {
    const search =
      '?search=O%27Brien+%25&searchMode=address&status=CHURNED&sort=dateOfBirth&order=desc&page=3&pageSize=100';
    const query = parseListQuery(search);
    expect(query).toEqual({
      search: "O'Brien %",
      searchMode: 'address',
      status: 'CHURNED',
      sort: 'dateOfBirth',
      order: 'desc',
      page: 3,
      pageSize: 100,
    });
    expect(parseListQuery(formatListQuery(query))).toEqual(query);
  });

  it('drops only the invalid parameters', () => {
    expect(parseListQuery('?status=ACTIVE&page=0&pageSize=7&sort=nope&order=desc&x=1')).toEqual({
      ...DEFAULT_LIST_QUERY,
      status: 'ACTIVE',
    });
    expect(parseListQuery('?searchMode=everything&search=smi&page=2')).toEqual({
      ...DEFAULT_LIST_QUERY,
      search: 'smi',
      page: 2,
    });
  });

  it('falls back to defaults for nonsense', () => {
    expect(parseListQuery('?page=-1&pageSize=abc&status=active&search=%00')).toEqual(
      DEFAULT_LIST_QUERY,
    );
    expect(parseListQuery(`?search=${'a'.repeat(101)}`)).toEqual(DEFAULT_LIST_QUERY);
  });

  it('defaults order to asc when only sort is given', () => {
    expect(parseListQuery('?sort=city')).toMatchObject({ sort: 'city', order: 'asc' });
  });

  it('resets to page 1 on every change except paging', () => {
    const onPage3 = { ...DEFAULT_LIST_QUERY, page: 3 };
    expect(applyUpdate(onPage3, { status: 'ACTIVE' }).page).toBe(1);
    expect(applyUpdate(onPage3, { search: 'x' }).page).toBe(1);
    expect(applyUpdate(onPage3, { pageSize: 50 }).page).toBe(1);
    expect(applyUpdate(onPage3, { page: 4 }).page).toBe(4);
  });

  it('clears search, status and sort', () => {
    const full = parseListQuery('?search=a&status=ACTIVE&sort=zip&order=desc');
    expect(applyUpdate(full, { search: '  ', status: undefined, sort: undefined })).toEqual(
      DEFAULT_LIST_QUERY,
    );
  });
});
