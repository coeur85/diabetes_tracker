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
