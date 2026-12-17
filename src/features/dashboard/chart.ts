import { combineDateTime, zonedDateParts } from '../../lib/datetime';
import { FUTURE_TOLERANCE_MS } from '../../lib/limits';
import type { GlucoseUnit } from '../glucose/schema';

/** The few fields of a reading the chart needs. */
export interface ChartReading {
  id: string;
  occurred_at: string;
  time_zone: string;
  value: number;
  unit: GlucoseUnit;
}

export interface UnitSplit<T extends ChartReading> {
  /** Readings in `unit`, oldest first (ties broken by id). */
  plotted: T[];
  /** How many readings are in the other unit and therefore left out. Never converted. */
  hiddenCount: number;
  /** The unit of the left-out readings. */
  hiddenUnit: GlucoseUnit;
}

/** The unit to plot: the user's setting, else the unit of the most recent reading, else mg/dL. */
export function chooseUnit(
  preferred: GlucoseUnit | undefined,
  readings: readonly ChartReading[],
): GlucoseUnit {
  if (preferred) return preferred;
  const latest = sortReadings(readings).at(-1);
  return latest?.unit ?? 'mg/dL';
}

function sortReadings<T extends ChartReading>(readings: readonly T[]): T[] {
  return [...readings].sort((a, b) => {
    const diff = new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime();
    if (diff !== 0) return diff;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/** Keeps only the readings in `unit`, in time order, and counts the rest. */
export function splitByUnit<T extends ChartReading>(
  readings: readonly T[],
  unit: GlucoseUnit,
): UnitSplit<T> {
  const plotted = sortReadings(readings.filter((r) => r.unit === unit));
  return {
    plotted,
    hiddenCount: readings.length - plotted.length,
    hiddenUnit: unit === 'mg/dL' ? 'mmol/L' : 'mg/dL',
  };
}

export interface YScale {
  /** Bottom gridline value. */
  min: number;
  /** Top gridline value. */
  max: number;
  /** Gridline values, bottom to top. */
  /** Gridline values from min to max: 3 to 5 of them. */
  ticks: number[];
}

/** The smallest total span of the axis, so a single value or identical values do not zoom in absurdly. */
const MIN_SPAN: Record<GlucoseUnit, number> = { 'mg/dL': 40, 'mmol/L': 2 };

/** Nice step sizes (1, 2, 2.5, 5 times a power of ten) in ascending order. */
function niceSteps(decimals: number): number[] {
  const steps: number[] = [];
  for (let exp = -2; exp <= 4; exp++) {
    for (const base of [1, 2, 2.5, 5]) {
      const step = round(base * 10 ** exp);
      // Keep gridline labels short: a whole number for mg/dL, at most one decimal for mmol/L.
      if (Number.isInteger(round(step * 10 ** decimals))) steps.push(step);
    }
  }
  return steps.sort((a, b) => a - b);
}

function round(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

/** Typical values, used for the axis when there is nothing to plot. */
const DEFAULT_VALUE: Record<GlucoseUnit, number> = { 'mg/dL': 100, 'mmol/L': 6 };

/**
 * Three gridlines (bottom, middle, top) at nice values that enclose `values` with a little room.
 * The tightest nice step wins; the axis never goes below zero.
 */
export function yScale(values: readonly number[], unit: GlucoseUnit): YScale {
  const decimals = unit === 'mg/dL' ? 0 : 1;
  const found = values.length > 0 ? values : [DEFAULT_VALUE[unit]];
  const lo = Math.min(...found);
  const hi = Math.max(...found);

  // Smallest nice step that fits the values in 2 to 4 intervals gives the tightest axis.
  for (const step of niceSteps(decimals)) {
    const pad = step * 0.25;
    const bottom = Math.max(0, round(Math.floor((lo - pad) / step) * step));
    const intervals = Math.max(2, Math.ceil(round((hi + pad - bottom) / step)));
    if (intervals > 4) continue;
    if (intervals * step < MIN_SPAN[unit]) continue;
    const ticks = Array.from({ length: intervals + 1 }, (_, i) => round(bottom + i * step));
    return { min: bottom, max: ticks[intervals] as number, ticks };
  }
  // Values beyond any sensible glucose range: use their exact extent.
  return { min: lo, max: hi, ticks: [lo, round((lo + hi) / 2), hi] };
}

/** Where an instant falls in [start, end) as a fraction 0..1, by real elapsed time (so 23 and 25 hour days work). */
export function dayFraction(iso: string, range: { start: string; end: string }): number {
  const start = new Date(range.start).getTime();
  const end = new Date(range.end).getTime();
  const t = new Date(iso).getTime();
  if (end <= start) return 0;
  return Math.min(1, Math.max(0, (t - start) / (end - start)));
}

export interface DayTick {
  fraction: number;
  label: string;
}

/** How far back the dashboard chart reaches. */
export const CHART_HOURS = 36;
const HOUR_MS = 3_600_000;

/** The instants the chart shows: the last CHART_HOURS hours up to `now`. */
export function chartWindow(now: Date): { start: string; end: string } {
  return {
    start: new Date(now.getTime() - CHART_HOURS * HOUR_MS).toISOString(),
    end: now.toISOString(),
  };
}

/**
 * The range to fetch for the chart. It starts on the hour before the window starts and reaches
 * an hour past it (plus the future-entry tolerance), so the query key changes once an hour
 * instead of every minute; `inWindow` trims the rows to the exact window.
 */
export function chartFetchRange(now: Date): { start: string; end: string } {
  const start = Math.floor((now.getTime() - CHART_HOURS * HOUR_MS) / HOUR_MS) * HOUR_MS;
  return {
    start: new Date(start).toISOString(),
    end: new Date(start + (CHART_HOURS + 1) * HOUR_MS + FUTURE_TOLERANCE_MS).toISOString(),
  };
}

/** Readings that fall in [start, end]. */
export function inWindow<T extends { occurred_at: string }>(
  readings: readonly T[],
  range: { start: string; end: string },
): T[] {
  const start = new Date(range.start).getTime();
  const end = new Date(range.end).getTime();
  return readings.filter((r) => {
    const t = new Date(r.occurred_at).getTime();
    return t >= start && t <= end;
  });
}

export interface WindowTick extends DayTick {
  /** A local midnight: drawn as a day boundary and labelled with the weekday. */
  midnight: boolean;
}

/** Keep labels off the left edge, where they would be clipped. */
const LEFT_EDGE = 0.06;
/** Keep labels clear of the "Now" label at the right edge. */
const RIGHT_EDGE = 0.85;

/**
 * Ticks at each local midnight (labelled with the short weekday) and noon (labelled with the
 * hour) inside the window, in `timeZone`. The right edge is left for the chart's "Now" label.
 */
export function windowTicks(
  range: { start: string; end: string },
  timeZone: string,
  locale?: string,
): WindowTick[] {
  const weekday = new Intl.DateTimeFormat(locale, { timeZone, weekday: 'short' });
  const hour = new Intl.DateTimeFormat(locale, { timeZone, hour: 'numeric' });
  const endDate = zonedDateParts(range.end, timeZone).date;
  const ticks: WindowTick[] = [];
  let date = zonedDateParts(range.start, timeZone).date;
  for (let guard = 0; date <= endDate && guard < 10; guard++) {
    for (const [time, midnight] of [
      ['00:00', true],
      ['12:00', false],
    ] as const) {
      const iso = combineDateTime(date, time, timeZone);
      const fraction = dayFraction(iso, range);
      if (fraction > LEFT_EDGE && fraction < RIGHT_EDGE) {
        const label = (midnight ? weekday : hour).format(new Date(iso));
        ticks.push({ fraction, label, midnight });
      }
    }
    date = nextDate(date);
  }
  return ticks;
}

/** The calendar day after a YYYY-MM-DD date. */
function nextDate(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export interface ChartGeometry {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface ChartPoint {
  id: string;
  x: number;
  y: number;
}

/** Plot-area coordinates for a fraction along the day. */
export function xAt(fraction: number, g: ChartGeometry): number {
  return round(g.left + fraction * (g.width - g.left - g.right));
}

/** Plot-area coordinate for a value on the scale (larger values are higher up). */
export function yAt(value: number, scale: YScale, g: ChartGeometry): number {
  const span = scale.max - scale.min;
  const fraction = span > 0 ? (value - scale.min) / span : 0.5;
  return round(g.height - g.bottom - fraction * (g.height - g.top - g.bottom));
}

export function plotPoints(
  readings: readonly ChartReading[],
  range: { start: string; end: string },
  scale: YScale,
  g: ChartGeometry,
): ChartPoint[] {
  return readings.map((r) => ({
    id: r.id,
    x: xAt(dayFraction(r.occurred_at, range), g),
    y: yAt(r.value, scale, g),
  }));
}
