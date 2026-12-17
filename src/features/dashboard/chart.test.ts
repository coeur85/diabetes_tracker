import { localDayRange } from '../../lib/datetime';
import {
  chooseUnit,
  dayFraction,
  dayTicks,
  plotPoints,
  splitByUnit,
  xAt,
  yAt,
  yScale,
  type ChartGeometry,
  type ChartReading,
} from './chart';

const r = (
  id: string,
  at: string,
  value: number,
  unit: ChartReading['unit'] = 'mg/dL',
): ChartReading => ({ id, occurred_at: at, time_zone: 'UTC', value, unit });

describe('chooseUnit', () => {
  it('prefers the setting, else the unit of the latest reading, else mg/dL', () => {
    const readings = [
      r('a', '2026-01-15T08:00:00Z', 100, 'mg/dL'),
      r('b', '2026-01-15T09:00:00Z', 6, 'mmol/L'),
    ];
    expect(chooseUnit('mg/dL', readings)).toBe('mg/dL');
    expect(chooseUnit(undefined, readings)).toBe('mmol/L');
    expect(chooseUnit(undefined, [])).toBe('mg/dL');
  });
});

describe('splitByUnit', () => {
  it('keeps one unit in time order and counts the other without converting', () => {
    const split = splitByUnit(
      [
        r('c', '2026-01-15T10:00:00Z', 140),
        r('b', '2026-01-15T09:00:00Z', 7.2, 'mmol/L'),
        r('a', '2026-01-15T08:00:00Z', 95),
      ],
      'mg/dL',
    );
    expect(split.plotted.map((x) => [x.id, x.value])).toEqual([
      ['a', 95],
      ['c', 140],
    ]);
    expect(split.hiddenCount).toBe(1);
    expect(split.hiddenUnit).toBe('mmol/L');
  });

  it('handles no readings', () => {
    expect(splitByUnit([], 'mmol/L')).toEqual({
      plotted: [],
      hiddenCount: 0,
      hiddenUnit: 'mg/dL',
    });
  });
});

describe('yScale', () => {
  it('encloses the values with the tightest nice range of 3 to 5 gridlines', () => {
    expect(yScale([95, 180], 'mg/dL').ticks).toEqual([50, 100, 150, 200]);
    expect(yScale([110, 135], 'mg/dL').ticks).toEqual([100, 110, 120, 130, 140]);
    expect(yScale([100], 'mg/dL').ticks).toEqual([80, 100, 120]);
    expect(yScale([40, 400], 'mg/dL').ticks).toEqual([0, 200, 400, 600]);
  });

  it('keeps every value inside the range with room to spare', () => {
    for (const values of [[70], [250, 255], [40, 400], [101, 199]]) {
      const scale = yScale(values, 'mg/dL');
      expect(scale.min).toBeLessThan(Math.min(...values));
      expect(scale.max).toBeGreaterThan(Math.max(...values));
      expect(scale.ticks.length).toBeGreaterThanOrEqual(3);
      expect(scale.ticks.length).toBeLessThanOrEqual(5);
    }
  });

  it('uses whole numbers for mg/dL and at most one decimal for mmol/L', () => {
    for (const values of [[93, 97], [100], [101, 133]]) {
      expect(yScale(values, 'mg/dL').ticks.every(Number.isInteger)).toBe(true);
    }
    for (const values of [[5.2, 7.8], [6], [4.1, 12.4]]) {
      const { ticks } = yScale(values, 'mmol/L');
      expect(ticks.every((t) => Number.isInteger(Math.round(t * 10 * 1e6) / 1e6))).toBe(true);
    }
  });

  it('does not zoom in on one value or identical values', () => {
    const one = yScale([100], 'mg/dL');
    expect(one.max - one.min).toBeGreaterThanOrEqual(40);
    expect(yScale([100, 100, 100], 'mg/dL')).toEqual(one);
    const mmol = yScale([6.1], 'mmol/L');
    expect(mmol.max - mmol.min).toBeGreaterThanOrEqual(2);
    expect(mmol.min).toBeLessThan(6.1);
    expect(mmol.max).toBeGreaterThan(6.1);
  });

  it('never goes below zero and has a default range for no values', () => {
    expect(yScale([20], 'mg/dL').min).toBe(0);
    const empty = yScale([], 'mg/dL');
    expect(empty.max).toBeGreaterThan(empty.min);
  });
});

describe('dayFraction', () => {
  const day = { start: '2026-01-15T00:00:00.000Z', end: '2026-01-16T00:00:00.000Z' };

  it('positions by elapsed time and clamps to the day', () => {
    expect(dayFraction('2026-01-15T00:00:00Z', day)).toBe(0);
    expect(dayFraction('2026-01-15T06:00:00Z', day)).toBe(0.25);
    expect(dayFraction('2026-01-15T18:00:00Z', day)).toBe(0.75);
    expect(dayFraction('2026-01-14T23:00:00Z', day)).toBe(0);
    expect(dayFraction('2026-01-16T01:00:00Z', day)).toBe(1);
  });

  it('uses the real length of a 23 hour (spring forward) day', () => {
    const range = localDayRange(new Date('2026-03-29T12:00:00Z'), 'Europe/Berlin');
    expect((new Date(range.end).getTime() - new Date(range.start).getTime()) / 3_600_000).toBe(23);
    // 12:00 Berlin summer time is 10:00Z, 11 hours of 23 after the start at 23:00Z.
    expect(dayFraction('2026-03-29T10:00:00Z', range)).toBeCloseTo(11 / 23, 10);
  });

  it('uses the real length of a 25 hour (fall back) day', () => {
    const range = localDayRange(new Date('2026-10-25T12:00:00Z'), 'Europe/Berlin');
    expect((new Date(range.end).getTime() - new Date(range.start).getTime()) / 3_600_000).toBe(25);
    expect(dayFraction('2026-10-25T11:00:00Z', range)).toBeCloseTo(13 / 25, 10);
  });

  it('copes with an empty range', () => {
    expect(dayFraction('2026-01-15T06:00:00Z', { start: day.start, end: day.start })).toBe(0);
  });
});

describe('dayTicks', () => {
  it('places 0, 6, 12, 18 and 24 h on an ordinary day', () => {
    const range = { start: '2026-01-15T00:00:00.000Z', end: '2026-01-16T00:00:00.000Z' };
    const ticks = dayTicks(range, 'UTC', 'en-GB');
    expect(ticks.map((t) => t.fraction)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(ticks.map((t) => t.label)).toEqual(['00', '06', '12', '18', '00']);
  });

  it('follows the device locale hour format', () => {
    const range = { start: '2026-01-15T00:00:00.000Z', end: '2026-01-16T00:00:00.000Z' };
    const labels = dayTicks(range, 'UTC', 'en-US').map((t) => t.label.replace(/\s/g, ' '));
    expect(labels).toEqual(['12 AM', '6 AM', '12 PM', '6 PM', '12 AM']);
  });

  it('puts the wall-clock hours at their real positions on a DST day', () => {
    const range = localDayRange(new Date('2026-03-29T12:00:00Z'), 'Europe/Berlin');
    const fractions = dayTicks(range, 'Europe/Berlin', 'en-GB').map((t) => t.fraction);
    // 06:00 local is after the skipped hour: 5 elapsed hours of 23.
    expect(fractions[1]).toBeCloseTo(5 / 23, 10);
    expect(fractions[2]).toBeCloseTo(11 / 23, 10);
    expect(fractions[3]).toBeCloseTo(17 / 23, 10);
    expect(fractions[4]).toBe(1);
  });
});

describe('plotPoints', () => {
  const g: ChartGeometry = { width: 320, height: 200, left: 40, right: 10, top: 10, bottom: 30 };
  const day = { start: '2026-01-15T00:00:00.000Z', end: '2026-01-16T00:00:00.000Z' };

  it('maps time to x and value to y (higher values higher up)', () => {
    const scale = { min: 0, max: 200, ticks: [0, 100, 200] as [number, number, number] };
    const [a, b] = plotPoints(
      [r('a', '2026-01-15T12:00:00Z', 0), r('b', '2026-01-15T18:00:00Z', 200)],
      day,
      scale,
      g,
    );
    expect(a).toEqual({ id: 'a', x: 175, y: 170 });
    expect(b).toEqual({ id: 'b', x: 242.5, y: 10 });
    expect(xAt(0, g)).toBe(40);
    expect(xAt(1, g)).toBe(310);
    expect(yAt(100, scale, g)).toBe(90);
  });

  it('returns nothing for no readings', () => {
    expect(plotPoints([], day, yScale([], 'mg/dL'), g)).toEqual([]);
  });
});
