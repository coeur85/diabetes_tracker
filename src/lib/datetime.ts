import { TZDate } from '@date-fns/tz';
import { startOfDay } from 'date-fns';

/** The device's current IANA time zone, e.g. "Africa/Cairo". */
export function currentTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** UTC ISO start (inclusive) and end (exclusive) of the local calendar day containing `date` in `timeZone`. */
export function localDayRange(date: Date, timeZone: string): { start: string; end: string } {
  const zoned = new TZDate(date.getTime(), timeZone);
  const start = startOfDay(zoned);
  const nextDay = new TZDate(
    zoned.getFullYear(),
    zoned.getMonth(),
    zoned.getDate() + 1,
    0,
    0,
    0,
    timeZone,
  );
  return { start: utcIso(start), end: utcIso(nextDay) };
}

/** Interprets YYYY-MM-DD plus HH:mm as wall-clock time in `timeZone` and returns a UTC ISO instant. */
export function combineDateTime(date: string, time: string, timeZone: string): string {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const tm = /^(\d{2}):(\d{2})$/.exec(time);
  if (!dm || !tm) throw new Error('Invalid date or time format');
  const [y, mo, d] = [Number(dm[1]), Number(dm[2]), Number(dm[3])] as [number, number, number];
  const [h, mi] = [Number(tm[1]), Number(tm[2])] as [number, number];
  return utcIso(new TZDate(y, mo - 1, d, h, mi, 0, timeZone));
}

/** Formats an ISO instant in the given zone using the device locale (or `locale`). */
export function formatInZone(iso: string, timeZone: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

/** TZDate.toISOString() keeps the zone offset; we always want a UTC instant. */
function utcIso(d: Date): string {
  return new Date(d.getTime()).toISOString();
}

/** Time only (e.g. "08:10") for an instant, in the given zone. */
export function formatTimeInZone(iso: string, timeZone: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { timeZone, timeStyle: 'short' }).format(new Date(iso));
}

/** The wall-clock date (YYYY-MM-DD) and time (HH:mm) of an instant in `timeZone`. */
export function zonedDateParts(iso: string, timeZone: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
  };
}

/**
 * Short relative description of `iso` as seen at `now`, using calendar days in `timeZone`:
 * "Just now", "38 min ago", "2 h 10 min ago", "Yesterday 22:15", or the date when older.
 */
export function formatRelative(iso: string, now: Date, timeZone: string, locale?: string): string {
  const diffMs = now.getTime() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const thenDay = zonedDateParts(iso, timeZone).date;
  const today = zonedDateParts(now.toISOString(), timeZone).date;
  if (thenDay === today) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m === 0 ? `${h} h ago` : `${h} h ${m} min ago`;
  }
  const yesterday = new Date(
    Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8) - 1),
  )
    .toISOString()
    .slice(0, 10);
  if (thenDay === yesterday) return `Yesterday ${formatTimeInZone(iso, timeZone, locale)}`;
  return new Intl.DateTimeFormat(locale, { timeZone, dateStyle: 'medium' }).format(new Date(iso));
}

/** The calendar date `days` after (or, if negative, before) a YYYY-MM-DD date. */
export function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Whether `value` is a real calendar date in YYYY-MM-DD form. */
export function isValidDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}
