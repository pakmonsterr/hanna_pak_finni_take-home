/**
 * Table state in the URL (spec: Table state in the URL). The query string is the single
 * source of truth for search, searchMode, status, sort, order, page and pageSize. It's read
 * through the shared `ListQuerySchema`, so a bad value falls back to its default instead of
 * breaking the page.
 */
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { ListQuerySchema, type ListQuery } from '@fakey/shared';
import { listQueryString } from '../api/client';

const KEYS = ['search', 'searchMode', 'status', 'sort', 'order', 'page', 'pageSize'] as const;

export const DEFAULT_LIST_QUERY: ListQuery = ListQuerySchema.parse({});

/**
 * Parses a query string into table state. Unknown parameters are ignored, and each invalid
 * parameter is dropped (falling back to its default), so one bad value doesn't reset the rest.
 */
export function parseListQuery(search: string): ListQuery {
  const params = new URLSearchParams(search);
  const input: Record<string, string> = {};
  for (const key of KEYS) {
    const value = params.get(key);
    if (value !== null) input[key] = value;
  }
  // Each pass drops the parameters with problems; two passes cover every case, since
  // dropping a bad `sort` can only make `order` invalid in turn.
  for (let attempt = 0; attempt < 3; attempt++) {
    const result = ListQuerySchema.safeParse(input);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      const key = issue.path[0];
      if (typeof key === 'string') delete input[key];
    }
  }
  return DEFAULT_LIST_QUERY;
}

/** Turns table state back into a query string (`''` or `?…`), leaving defaults out. */
export const formatListQuery = listQueryString;

const listeners = new Set<() => void>();
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}
const getSearch = () => window.location.search;

/** Changes to apply. `page` resets to 1 unless the update sets it. */
export type ListQueryUpdate = Partial<{
  search: string | undefined;
  searchMode: ListQuery['searchMode'];
  status: ListQuery['status'];
  sort: { column: NonNullable<ListQuery['sort']>; order: 'asc' | 'desc' } | undefined;
  page: number;
  pageSize: ListQuery['pageSize'];
}>;

export function applyUpdate(current: ListQuery, update: ListQueryUpdate): ListQuery {
  const next: ListQuery = { ...current, page: update.page ?? 1 };
  if ('search' in update) {
    if (update.search !== undefined && update.search.trim() !== '') next.search = update.search;
    else delete next.search;
  }
  if (update.searchMode !== undefined) next.searchMode = update.searchMode;
  if ('status' in update) {
    if (update.status === undefined) delete next.status;
    else next.status = update.status;
  }
  if ('sort' in update) {
    if (update.sort === undefined) {
      delete next.sort;
      delete next.order;
    } else {
      next.sort = update.sort.column;
      next.order = update.sort.order;
    }
  }
  if (update.pageSize !== undefined) next.pageSize = update.pageSize;
  return next;
}

/**
 * Reads and writes the table state in the URL. Updates push a history entry (so back and
 * forward work); pass `{ replace: true }` for changes that shouldn't, such as typing.
 */
export function useListQuery() {
  const search = useSyncExternalStore(subscribe, getSearch);
  const query = useMemo(() => parseListQuery(search), [search]);

  const setQuery = useCallback((update: ListQueryUpdate, options?: { replace?: boolean }) => {
    const next = applyUpdate(parseListQuery(window.location.search), update);
    const url = `${window.location.pathname}${formatListQuery(next)}${window.location.hash}`;
    if (options?.replace) window.history.replaceState(null, '', url);
    else window.history.pushState(null, '', url);
    listeners.forEach((listener) => listener());
  }, []);

  return [query, setQuery] as const;
}
