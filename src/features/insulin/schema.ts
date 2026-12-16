import { z } from 'zod';
import { combineDateTime } from '../../lib/datetime';
import { occurredAtIssue } from '../../lib/occurredAt';

/** Date and time are validated as wall-clock time in `timeZone` (the record's zone). */
export function insulinSchema(timeZone: string, now: () => number = Date.now) {
  return z.object({ date: z.string(), time: z.string() }).superRefine((data, ctx) => {
    const issue = occurredAtIssue(data.date, data.time, timeZone, now());
    if (issue) ctx.addIssue({ code: 'custom', path: [issue.field], message: issue.message });
  });
}

export type InsulinFormValues = z.infer<ReturnType<typeof insulinSchema>>;

export interface InsulinInput {
  occurred_at: string;
  time_zone: string;
}

export function toInsulinInput(values: InsulinFormValues, timeZone: string): InsulinInput {
  return {
    occurred_at: combineDateTime(values.date, values.time, timeZone),
    time_zone: timeZone,
  };
}
