import { NO_TYPE_MESSAGE, reportSchema } from './schema';

const schema = reportSchema('2026-12-18');
const ok = { from: '2026-12-12', to: '2026-12-18', glucose: true, insulin: true, meals: true };

function messages(values: object) {
  const result = schema.safeParse({ ...ok, ...values });
  return result.success ? [] : result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
}

describe('reportSchema', () => {
  it('accepts a valid range', () => {
    expect(messages({})).toEqual([]);
    expect(messages({ from: '2026-12-18' })).toEqual([]);
  });

  it('requires valid dates', () => {
    expect(messages({ from: '' })).toEqual(['from: Enter a start date']);
    expect(messages({ to: '2026-02-30' })).toEqual(['to: Enter an end date']);
  });

  it('rejects from after to', () => {
    expect(messages({ from: '2026-12-18', to: '2026-12-17' })).toEqual([
      'from: The start date must be on or before the end date',
    ]);
  });

  it('rejects an end date after today', () => {
    expect(messages({ to: '2026-12-19' })).toEqual(['to: The end date cannot be in the future']);
  });

  it('rejects a start date before the earliest allowed date', () => {
    expect(messages({ from: '1999-12-31' })).toEqual([
      'from: The start date is too far in the past',
    ]);
    expect(messages({ from: '2000-01-01' })).toEqual([]);
  });

  it('requires at least one type', () => {
    expect(messages({ glucose: false, insulin: false, meals: false })).toEqual([
      `glucose: ${NO_TYPE_MESSAGE}`,
    ]);
    expect(messages({ glucose: false, insulin: true, meals: false })).toEqual([]);
  });
});
