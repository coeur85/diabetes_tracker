import { combineDateTime } from '../../lib/datetime';
import {
  glucoseSchema,
  MG_DL_MESSAGE,
  MMOL_L_MESSAGE,
  parseGlucoseValue,
  toGlucoseInput,
  formatGlucose,
  type GlucoseUnit,
} from './schema';

const NOW = Date.UTC(2026, 5, 1, 12, 0);
const schema = glucoseSchema('UTC', () => NOW);

function check(value: string, unit: GlucoseUnit, date = '2026-05-01', time = '08:00') {
  const result = schema.safeParse({ value, unit, date, time });
  return result.success
    ? null
    : result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
}

describe('glucose schema: mg/dL', () => {
  it.each(['10', '1000', '142', '142.0'])('accepts %s', (v) => {
    expect(check(v, 'mg/dL')).toBeNull();
  });
  it.each(['9', '1001', '10.5', '', 'abc', '-50', '1e3'])('rejects %s', (v) => {
    expect(check(v, 'mg/dL')).toEqual([`value: ${MG_DL_MESSAGE}`]);
  });
  it('uses the friendly message', () => {
    expect(MG_DL_MESSAGE).toBe('Enter a whole number between 10 and 1000 mg/dL');
  });
});

describe('glucose schema: mmol/L', () => {
  it.each(['0.5', '55.5', '7.8', '7', '7,8'])('accepts %s', (v) => {
    expect(check(v, 'mmol/L')).toBeNull();
  });
  it.each(['0.4', '55.6', '7.85', '', 'x'])('rejects %s', (v) => {
    expect(check(v, 'mmol/L')).toEqual([`value: ${MMOL_L_MESSAGE}`]);
  });
  it('uses the friendly message', () => {
    expect(MMOL_L_MESSAGE).toBe('Enter a value between 0.5 and 55.5 mmol/L');
  });
});

describe('glucose schema: time', () => {
  it('rejects a time in the future with "Time can\'t be in the future"', () => {
    expect(check('100', 'mg/dL', '2026-06-01', '12:11')).toEqual([
      "time: Time can't be in the future",
    ]);
  });
  it('allows the 10 minute clock-skew tolerance', () => {
    expect(check('100', 'mg/dL', '2026-06-01', '12:10')).toBeNull();
  });
  it('judges the time in the given zone', () => {
    // 14:30 in Cairo (UTC+3 in June) is 11:30 UTC: in the past. 15:30 Cairo is 12:30 UTC: future.
    const cairo = glucoseSchema('Africa/Cairo', () => NOW);
    const base = { value: '100', unit: 'mg/dL' as const, date: '2026-06-01' };
    expect(cairo.safeParse({ ...base, time: '14:30' }).success).toBe(true);
    expect(cairo.safeParse({ ...base, time: '15:30' }).success).toBe(false);
  });
  it('rejects dates before 2000 and missing values', () => {
    expect(check('100', 'mg/dL', '1999-12-31', '23:00')).toEqual([
      'date: Enter a date on or after 1 January 2000',
    ]);
    expect(check('100', 'mg/dL', '', '')).toEqual(['date: Enter a date']);
  });
});

describe('parseGlucoseValue and payload', () => {
  it('does not convert between units', () => {
    expect(parseGlucoseValue('100', 'mg/dL')).toBe(100);
    expect(parseGlucoseValue('100', 'mmol/L')).toBeNull();
  });
  it('builds the payload with the given zone', () => {
    expect(
      toGlucoseInput(
        { value: '7,8', unit: 'mmol/L', date: '2026-05-01', time: '08:00' },
        'Africa/Cairo',
      ),
    ).toEqual({
      occurred_at: combineDateTime('2026-05-01', '08:00', 'Africa/Cairo'),
      time_zone: 'Africa/Cairo',
      value: 7.8,
      unit: 'mmol/L',
    });
  });
  it('formats with the value own unit', () => {
    expect(formatGlucose(142, 'mg/dL')).toBe('142 mg/dL');
    expect(formatGlucose(7.8, 'mmol/L')).toBe('7.8 mmol/L');
    expect(formatGlucose(7, 'mmol/L')).toBe('7.0 mmol/L');
  });
});
