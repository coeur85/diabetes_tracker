import { PAGE_SIZE } from './limits';

/** Keyset cursor: the last row of the previous page. */
export interface Cursor {
  occurred_at: string;
  id: string;
}

export interface Page<T> {
  items: T[];
  nextCursor: Cursor | null;
}

/**
 * PostgREST `or` filter selecting rows strictly after the cursor in (occurred_at desc, id desc)
 * order, or in (occurred_at asc, id asc) order when `ascending`.
 */
export function cursorFilter(cursor: Cursor, ascending = false): string {
  const op = ascending ? 'gt' : 'lt';
  return `occurred_at.${op}."${cursor.occurred_at}",and(occurred_at.eq."${cursor.occurred_at}",id.${op}.${cursor.id})`;
}

/** Rows are fetched with limit PAGE_SIZE + 1 so we know whether another page exists. */
export function toPage<T extends Cursor>(rows: T[]): Page<T> {
  const items = rows.slice(0, PAGE_SIZE);
  const last = items[items.length - 1];
  const hasMore = rows.length > PAGE_SIZE && last !== undefined;
  return { items, nextCursor: hasMore ? { occurred_at: last.occurred_at, id: last.id } : null };
}
