import { z } from 'zod';
import { isValidDate } from '../../lib/datetime';
import { EARLIEST_DATE } from '../../lib/limits';

export const NO_TYPE_MESSAGE = 'Choose at least one type';

/** `today` is the device's current local date (YYYY-MM-DD). */
export function reportSchema(today: string) {
  return z
    .object({
      from: z.string(),
      to: z.string(),
      glucose: z.boolean(),
      insulin: z.boolean(),
      meals: z.boolean(),
    })
    .superRefine((data, ctx) => {
      const fromOk = isValidDate(data.from);
      const toOk = isValidDate(data.to);
      if (!fromOk) ctx.addIssue({ code: 'custom', path: ['from'], message: 'Enter a start date' });
      else if (data.from < EARLIEST_DATE) {
        ctx.addIssue({
          code: 'custom',
          path: ['from'],
          message: 'The start date is too far in the past',
        });
      }
      if (!toOk) ctx.addIssue({ code: 'custom', path: ['to'], message: 'Enter an end date' });
      else if (data.to > today) {
        ctx.addIssue({
          code: 'custom',
          path: ['to'],
          message: 'The end date cannot be in the future',
        });
      }
      if (fromOk && toOk && data.from > data.to) {
        ctx.addIssue({
          code: 'custom',
          path: ['from'],
          message: 'The start date must be on or before the end date',
        });
      }
      if (!data.glucose && !data.insulin && !data.meals) {
        ctx.addIssue({ code: 'custom', path: ['glucose'], message: NO_TYPE_MESSAGE });
      }
    });
}

export type ReportFormValues = z.infer<ReturnType<typeof reportSchema>>;
