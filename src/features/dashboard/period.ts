import { isValidDate, shiftDate, zonedDateParts } from '../../lib/datetime';
import { EARLIEST_DATE, FUTURE_TOLERANCE_MS } from '../../lib/limits';
import { reportRange } from '../report/report';

export type PeriodOption = '24h' | '36h' | '2d' | '1w' | 'custom';

export const PERIOD_OPTIONS: readonly { value: PeriodOption; label: string }[] = [
  { value: '24h', label: '24 hours' },
  { value: '36h', label: '36 hours' },
  { value: '2d', label: '2 days' },
  { value: '1w', label: '1 week' },
  { value: 'custom', label: 'Period' },
];

export const DEFAULT_PERIOD: PeriodOption = '36h';

/** How far back each rolling option reaches. */
const ROLLING_HOURS: Record<Exclude<PeriodOption, 'custom'>, number> = {
  '24h': 24,
  '36h': 36,
  '2d': 48,
  '1w': 168,
};

const ROLLING_TITLES: Record<Exclude<PeriodOption, 'custom'>, string> = {
  '24h': 'Last 24 hours',
  '36h': 'Last 36 hours',
  '2d': 'Last 2 days',
  '1w': 'Last week',
};

/** Longest custom range: beyond about a month the chart's points and day labels get too dense to read. */
export const MAX_CUSTOM_DAYS = 31;

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

export interface TimeRange {
  start: string;
  end: string;
}

export interface CustomRange {
  /** YYYY-MM-DD, as typed into the date inputs (so possibly empty or invalid). */
  from: string;
  to: string;
}

export interface CustomRangeErrors {
  from?: string;
  to?: string;
}

/** The instants shown for a rolling option: the last `hours` hours up to `now`. */
export function rollingWindow(hours: number, now: Date): TimeRange {
  return {
    start: new Date(now.getTime() - hours * HOUR_MS).toISOString(),
    end: now.toISOString(),
  };
}

/**
 * The range to fetch for a rolling option. It starts on the hour before the window starts and
 * reaches an hour past it (plus the future-entry tolerance), so the query key changes once an
 * hour instead of every minute; `inWindow` trims the rows to the exact window.
 */
export function rollingFetchRange(hours: number, now: Date): TimeRange {
  const start = Math.floor((now.getTime() - hours * HOUR_MS) / HOUR_MS) * HOUR_MS;
  return {
    start: new Date(start).toISOString(),
    end: new Date(start + (hours + 1) * HOUR_MS + FUTURE_TOLERANCE_MS).toISOString(),
  };
}

/** The last 7 days, today included. */
export function defaultCustomRange(today: string): CustomRange {
  return { from: shiftDate(today, -6), to: today };
}

/** Plain-language problems with a custom range, per field; empty when it can be fetched. `today` is the local date. */
export function validateCustomRange(range: CustomRange, today: string): CustomRangeErrors {
  const errors: CustomRangeErrors = {};
  const fromOk = isValidDate(range.from);
  const toOk = isValidDate(range.to);
  if (!fromOk) errors.from = 'Enter a start date';
  else if (range.from < EARLIEST_DATE) errors.from = 'The start date is too far in the past';
  if (!toOk) errors.to = 'Enter an end date';
  else if (range.to > today) errors.to = 'The end date cannot be in the future';
  if (fromOk && toOk && !errors.from && !errors.to) {
    if (range.from > range.to) {
      errors.from = 'The start date must be on or before the end date';
    } else if (daysBetween(range.from, range.to) + 1 > MAX_CUSTOM_DAYS) {
      errors.from = `Choose up to ${MAX_CUSTOM_DAYS} days`;
    }
  }
  return errors;
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** The dashboard's selection turned into what to show and fetch. */
export interface ResolvedPeriod {
  id: PeriodOption;
  /** The exact instants shown. */
  window: TimeRange;
  /** What to query; a superset of `window` for rolling options. */
  fetch: TimeRange;
  /** A rolling window ends at "now"; a custom one covers whole days. */
  rolling: boolean;
  /** e.g. "Last 36 hours" or "1 Dec – 7 Dec". */
  title: string;
  /** `title` as it reads mid-sentence, e.g. "last 36 hours". */
  phrase: string;
}

/** Null when a custom range is not valid. `timeZone` is the device's: it defines "today" and the custom days. */
export function resolvePeriod(
  option: PeriodOption,
  custom: CustomRange,
  now: Date,
  timeZone: string,
  locale?: string,
): ResolvedPeriod | null {
  if (option !== 'custom') {
    const hours = ROLLING_HOURS[option];
    const title = ROLLING_TITLES[option];
    return {
      id: option,
      window: rollingWindow(hours, now),
      fetch: rollingFetchRange(hours, now),
      rolling: true,
      title,
      phrase: title.toLowerCase(),
    };
  }
  const today = zonedDateParts(now.toISOString(), timeZone).date;
  if (Object.keys(validateCustomRange(custom, today)).length > 0) return null;
  const range = reportRange(custom.from, custom.to, timeZone);
  const title = customTitle(custom, locale);
  return { id: option, window: range, fetch: range, rolling: false, title, phrase: title };
}

/** "1 Dec – 7 Dec" (or just "1 Dec"), in the device locale. */
function customTitle({ from, to }: CustomRange, locale?: string): string {
  const format = new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  });
  const day = (date: string) => format.format(new Date(`${date}T00:00:00Z`));
  return from === to ? day(from) : `${day(from)} – ${day(to)}`;
}

/** Whether the window touches more than one local calendar day, i.e. whether the log needs day headings. */
export function spansDays(window: TimeRange, timeZone: string): boolean {
  const last = new Date(new Date(window.end).getTime() - 1).toISOString();
  return zonedDateParts(window.start, timeZone).date !== zonedDateParts(last, timeZone).date;
}
