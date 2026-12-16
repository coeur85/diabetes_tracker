import { combineDateTime } from '../../lib/datetime';
import { insulinSchema, toInsulinInput } from './schema';

const NOW = Date.UTC(2026, 5, 1, 12, 0);
const schema = insulinSchema('UTC', () => NOW);

describe('insulin schema', () => {
  it('accepts a past time', () => {
    expect(schema.safeParse({ date: '2026-05-01', time: '08:00' }).success).toBe(true);
  });

  it('rejects the future and missing fields', () => {
    const future = schema.safeParse({ date: '2026-06-01', time: '12:11' });
    expect(future.success ? [] : future.error.issues.map((i) => i.message)).toEqual([
      "Time can't be in the future",
    ]);
    expect(schema.safeParse({ date: '2026-05-01', time: '' }).success).toBe(false);
  });

  it('builds the payload in the given zone', () => {
    expect(toInsulinInput({ date: '2026-05-01', time: '08:00' }, 'Asia/Tokyo')).toEqual({
      occurred_at: combineDateTime('2026-05-01', '08:00', 'Asia/Tokyo'),
      time_zone: 'Asia/Tokyo',
    });
  });
});
