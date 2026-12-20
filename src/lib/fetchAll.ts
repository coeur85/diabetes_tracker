import type { Cursor } from './keyset';

/** PostgREST returns at most this many rows per request (supabase/config.toml max_rows). */
export const PAGE = 1000;

/**
 * Runs `fetchPage(after)` until a page comes back short. Each page must hold up to PAGE rows
 * strictly after `after` (null for the first page) in an (occurred_at, id) order, so a record
 * added or deleted mid-fetch cannot shift later pages and skip or repeat a row.
 */
export async function fetchAll<T extends Cursor>(
  fetchPage: (after: Cursor | null) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  let after: Cursor | null = null;
  for (;;) {
    const { data, error } = await fetchPage(after);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    const last = page.at(-1);
    if (page.length < PAGE || !last) return rows;
    after = { occurred_at: last.occurred_at, id: last.id };
  }
}
