import { PAGE, fetchAll } from './fetchAll';
import type { Cursor } from './keyset';

const row = (i: number): Cursor => ({
  occurred_at: new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString(),
  id: `id-${String(i).padStart(5, '0')}`,
});

/** A fake table in ascending (occurred_at, id) order, served a page at a time after the cursor. */
function pages(rows: Cursor[]) {
  return vi.fn((after: Cursor | null) => {
    const start = after ? rows.findIndex((r) => r.id === after.id) + 1 : 0;
    return Promise.resolve({ data: rows.slice(start, start + PAGE), error: null });
  });
}

describe('fetchAll', () => {
  it('requests each page after the last row of the previous one until a page comes back short', async () => {
    const rows = Array.from({ length: PAGE * 2 + 3 }, (_, i) => row(i));
    const fetchPage = pages(rows);
    expect(await fetchAll(fetchPage)).toEqual(rows);
    expect(fetchPage.mock.calls.map(([after]) => after)).toEqual([
      null,
      rows[PAGE - 1],
      rows[PAGE * 2 - 1],
    ]);
  });

  it('makes one more request when the last page is exactly full', async () => {
    const fetchPage = pages(Array.from({ length: PAGE }, (_, i) => row(i)));
    expect(await fetchAll(fetchPage)).toHaveLength(PAGE);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('keeps a row once when an edit moves it onto a later page', async () => {
    const rows = Array.from({ length: PAGE }, (_, i) => row(i));
    const moved = rows[0]!;
    const fetchPage = vi.fn((after: Cursor | null) =>
      Promise.resolve({ data: after ? [moved, row(PAGE)] : rows, error: null }),
    );
    const result = await fetchAll(fetchPage);
    expect(result).toHaveLength(PAGE + 1);
    expect(new Set(result.map((r) => r.id)).size).toBe(PAGE + 1);
  });

  it('throws the first error', async () => {
    const error = new Error('boom');
    await expect(fetchAll(() => Promise.resolve({ data: null, error }))).rejects.toBe(error);
  });
});
