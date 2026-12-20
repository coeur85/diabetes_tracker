import { PAGE } from '../../lib/fetchAll';
import { cursorFilter } from '../../lib/keyset';
import { fetchReportData } from './api';

interface Call {
  table: string;
  orders: [string, boolean][];
  limit?: number;
  or?: string;
}

const calls: Call[] = [];
let rowsByTable: Record<string, { id: string; occurred_at: string }[]> = {};

/** A fake PostgREST builder: records the query and serves the rows after the `or` cursor. */
function builder(table: string) {
  const call: Call = { table, orders: [] };
  calls.push(call);
  const b = {
    select: () => b,
    gte: () => b,
    lt: () => b,
    order: (column: string, { ascending }: { ascending: boolean }) => {
      call.orders.push([column, ascending]);
      return b;
    },
    limit: (n: number) => {
      call.limit = n;
      return b;
    },
    or: (filter: string) => {
      call.or = filter;
      return b;
    },
    then: (resolve: (value: { data: unknown[]; error: null }) => void) => {
      const rows = rowsByTable[table] ?? [];
      const afterId = call.or ? /id\.gt\.([\w-]+)\)$/.exec(call.or)?.[1] : undefined;
      const start = afterId ? rows.findIndex((r) => r.id === afterId) + 1 : 0;
      resolve({ data: rows.slice(start, start + (call.limit ?? rows.length)), error: null });
    },
  };
  return b;
}

vi.mock('../../lib/supabase', () => ({ getSupabase: () => ({ from: builder }) }));

const row = (i: number) => ({
  id: `id-${String(i).padStart(5, '0')}`,
  occurred_at: new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString(),
});

const range = { start: '2026-01-01T00:00:00.000Z', end: '2026-02-01T00:00:00.000Z' };

beforeEach(() => {
  calls.length = 0;
  rowsByTable = {};
});

describe('fetchReportData', () => {
  it('returns every row of a long range, oldest first, paging after the last row read', async () => {
    const glucose = Array.from({ length: PAGE + 5 }, (_, i) => row(i));
    rowsByTable = { glucose_readings: glucose };

    const data = await fetchReportData(range, { glucose: true, insulin: false, meals: false });

    expect(data.glucose).toEqual(glucose);
    expect(data.insulin).toEqual([]);
    expect(data.meals).toEqual([]);
    expect(calls.map((c) => c.table)).toEqual(['glucose_readings', 'glucose_readings']);
    for (const call of calls) {
      expect(call.orders).toEqual([
        ['occurred_at', true],
        ['id', true],
      ]);
      expect(call.limit).toBe(PAGE);
    }
    expect(calls[0]?.or).toBeUndefined();
    expect(calls[1]?.or).toBe(cursorFilter(glucose[PAGE - 1]!, true));
  });

  it('fetches only the ticked types', async () => {
    await fetchReportData(range, { glucose: false, insulin: true, meals: true });
    expect(calls.map((c) => c.table).sort()).toEqual(['insulin_injections', 'meals']);
  });
});
