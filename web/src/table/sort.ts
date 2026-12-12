import type { ListQuery, SortableColumn, SortOrder } from '@fakey/shared';

export type Sort = { column: SortableColumn; order: SortOrder } | undefined;

/**
 * Tri-state sorting (spec: Patient list tools): clicking a header cycles ascending →
 * descending → off. Off means the default order, newest first.
 */
export function nextSort(
  current: Pick<ListQuery, 'sort' | 'order'>,
  clicked: SortableColumn,
): Sort {
  if (current.sort !== clicked) return { column: clicked, order: 'asc' };
  if ((current.order ?? 'asc') === 'asc') return { column: clicked, order: 'desc' };
  return undefined;
}
