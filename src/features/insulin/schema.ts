import { z } from 'zod';
import { combineDateTime } from '../../lib/datetime';
import { INSULIN_UNITS_MAX, INSULIN_UNITS_MIN } from '../../lib/limits';
import { occurredAtIssue } from '../../lib/occurredAt';

export const UNITS_MESSAGE = `Enter a whole number of units between ${INSULIN_UNITS_MIN} and ${INSULIN_UNITS_MAX}`;

/** Parses typed text. Returns null unless it is a whole number within the limits. */
export function parseUnits(text: string): number | null {
  const normalized = text.trim();
  if (!/^\d+$/.test(normalized)) return null;
  const n = Number(normalized);
  return n >= INSULIN_UNITS_MIN && n <= INSULIN_UNITS_MAX ? n : null;
}

/** e.g. "1 unit", "8 units". */
export function formatUnits(units: number): string {
  return `${units} ${units === 1 ? 'unit' : 'units'}`;
}

/** Date and time are validated as wall-clock time in `timeZone` (the record's zone). */
export function insulinSchema(timeZone: string, now: () => number = Date.now) {
  return z
    .object({ units: z.string(), date: z.string(), time: z.string() })
    .superRefine((data, ctx) => {
      if (parseUnits(data.units) === null) {
        ctx.addIssue({ code: 'custom', path: ['units'], message: UNITS_MESSAGE });
      }
      const issue = occurredAtIssue(data.date, data.time, timeZone, now());
      if (issue) ctx.addIssue({ code: 'custom', path: [issue.field], message: issue.message });
    });
}

export type InsulinFormValues = z.infer<ReturnType<typeof insulinSchema>>;

export interface InsulinInput {
  occurred_at: string;
  time_zone: string;
  units: number;
}

export function toInsulinInput(values: InsulinFormValues, timeZone: string): InsulinInput {
  const units = parseUnits(values.units);
  if (units === null) throw new Error('Invalid insulin units');
  return {
    occurred_at: combineDateTime(values.date, values.time, timeZone),
    time_zone: timeZone,
    units,
  };
}
