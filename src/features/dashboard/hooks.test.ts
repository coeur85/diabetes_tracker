import { mergeActivity } from './hooks';

const g = (id: string, at: string) => ({
  id,
  occurred_at: at,
  time_zone: 'UTC',
  value: 100,
  unit: 'mg/dL' as const,
});
const i = (id: string, at: string) => ({ id, occurred_at: at, time_zone: 'UTC', units: 4 });
const m = (id: string, at: string) => ({
  id,
  occurred_at: at,
  time_zone: 'UTC',
  category: 'lunch' as const,
  description: 'Rice',
  carbs_g: null,
  protein_g: null,
  fat_g: null,
  kcal: null,
  nutrition_source: null,
});

describe('mergeActivity', () => {
  it('merges the three types oldest first and tags each with its kind', () => {
    const merged = mergeActivity(
      [g('g1', '2026-01-15T08:10:00Z'), g('g2', '2026-01-15T06:00:00Z')],
      [i('i1', '2026-01-15T07:40:00Z')],
      [m('m1', '2026-01-15T07:55:00Z')],
    );
    expect(merged.map((x) => [x.kind, x.id])).toEqual([
      ['glucose', 'g2'],
      ['insulin', 'i1'],
      ['meal', 'm1'],
      ['glucose', 'g1'],
    ]);
  });

  it('orders equal times by id, ascending, so the order is stable', () => {
    const at = '2026-01-15T08:00:00Z';
    const merged = mergeActivity([g('a', at)], [i('b', at)], [m('c', at)]);
    expect(merged.map((x) => x.id)).toEqual(['a', 'b', 'c']);
  });

  it('handles empty inputs and does not mutate them', () => {
    expect(mergeActivity([], [], [])).toEqual([]);
    const glucose = [g('1', '2026-01-15T01:00:00Z'), g('2', '2026-01-15T02:00:00Z')];
    mergeActivity(glucose, [], []);
    expect(glucose.map((x) => x.id)).toEqual(['1', '2']);
  });
});
