import { combineDateTime } from './datetime';
import { EARLIEST_DATE, FUTURE_TOLERANCE_MS } from './limits';

export const FUTURE_MESSAGE = "Time can't be in the future";
export const TOO_OLD_MESSAGE = 'Enter a date on or after 1 January 2000';

export interface OccurredAtIssue {
  field: 'date' | 'time';
  message: string;
}

/** Validates a date + time entered as wall-clock time in `timeZone`. Returns the first problem, or null. */
export function occurredAtIssue(
  date: string,
  time: string,
  timeZone: string,
  now: number = Date.now(),
): OccurredAtIssue | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { field: 'date', message: 'Enter a date' };
  if (!/^\d{2}:\d{2}$/.test(time)) return { field: 'time', message: 'Enter a time' };
  let instant: number;
  try {
    instant = Date.parse(combineDateTime(date, time, timeZone));
  } catch {
    return { field: 'date', message: 'Enter a valid date and time' };
  }
  if (Number.isNaN(instant)) return { field: 'date', message: 'Enter a valid date and time' };
  if (instant > now + FUTURE_TOLERANCE_MS) return { field: 'time', message: FUTURE_MESSAGE };
  if (instant < Date.parse(`${EARLIEST_DATE}T00:00:00Z`)) {
    return { field: 'date', message: TOO_OLD_MESSAGE };
  }
  return null;
}
