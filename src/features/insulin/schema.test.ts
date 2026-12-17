import { combineDateTime } from '../../lib/datetime';
import { formatUnits, insulinSchema, parseUnits, toInsulinInput, UNITS_MESSAGE } from './schema';

const NOW = Date.UTC(2026, 5, 1, 12, 0);
const schema = insulinSchema('UTC', () => NOW);

describe('insulin schema', () => {
  it('accepts units and a past time', () => {
    expect(schema.safeParse({ units: '8', date: '2026-05-01', time: '08:00' }).success).toBe(true);
  });

  it('rejects the future and missing fields', () => {
    const future = schema.safeParse({ units: '8', date: '2026-06-01', time: '12:11' });
    expect(future.success ? [] : future.error.issues.map((i) => i.message)).toEqual([
      "Time can't be in the future",
    ]);
    expect(schema.safeParse({ units: '8', date: '2026-05-01', time: '' }).success).toBe(false);
  });

  it('requires units', () => {
    const missing = schema.safeParse({ units: '', date: '2026-05-01', time: '08:00' });
    expect(missing.success ? [] : missing.error.issues.map((i) => i.message)).toEqual([
      UNITS_MESSAGE,
    ]);
  });

  it('builds the payload in the given zone', () => {
    expect(
      toInsulinInput({ units: ' 12 ', date: '2026-05-01', time: '08:00' }, 'Asia/Tokyo'),
    ).toEqual({
      occurred_at: combineDateTime('2026-05-01', '08:00', 'Asia/Tokyo'),
      time_zone: 'Asia/Tokyo',
      units: 12,
    });
  });
});

describe('parseUnits', () => {
  it.each([
    ['1', 1],
    ['8', 8],
    ['100', 100],
    [' 6 ', 6],
  ])('accepts %j', (text, expected) => {
    expect(parseUnits(text)).toBe(expected);
  });

  it.each(['', '0', '101', '2.5', '2,5', '-3', 'abc', '1e2'])('rejects %j', (text) => {
    expect(parseUnits(text)).toBeNull();
  });
});

describe('formatUnits', () => {
  it('uses the singular for one unit', () => {
    expect(formatUnits(1)).toBe('1 unit');
    expect(formatUnits(10)).toBe('10 units');
  });
});
