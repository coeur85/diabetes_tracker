import { z } from 'zod';
import { combineDateTime } from '../../lib/datetime';
import { MG_DL_MAX, MG_DL_MIN, MMOL_L_MAX, MMOL_L_MIN } from '../../lib/limits';
import { occurredAtIssue } from '../../lib/occurredAt';

export const GLUCOSE_UNITS = ['mg/dL', 'mmol/L'] as const;
export type GlucoseUnit = (typeof GLUCOSE_UNITS)[number];

export const MG_DL_MESSAGE = `Enter a whole number between ${MG_DL_MIN} and ${MG_DL_MAX} mg/dL`;
export const MMOL_L_MESSAGE = `Enter a value between ${MMOL_L_MIN} and ${MMOL_L_MAX} mmol/L`;

/** Parses typed text (a comma is accepted as the decimal separator). Returns null when not valid for the unit. */
export function parseGlucoseValue(text: string, unit: GlucoseUnit): number | null {
  const normalized = text.trim().replace(',', '.');
  if (unit === 'mg/dL') {
    if (!/^\d+(\.0+)?$/.test(normalized)) return null;
    const n = Number(normalized);
    return n >= MG_DL_MIN && n <= MG_DL_MAX ? n : null;
  }
  if (!/^\d+(\.\d)?$/.test(normalized)) return null;
  const n = Number(normalized);
  return n >= MMOL_L_MIN && n <= MMOL_L_MAX ? n : null;
}

/** The number as typed back into the form: whole for mg/dL, one decimal for mmol/L. */
export function glucoseValueText(value: number, unit: GlucoseUnit): string {
  return unit === 'mg/dL' ? String(value) : value.toFixed(1);
}

/** Value with its own unit, e.g. "142 mg/dL" or "7.8 mmol/L". */
export function formatGlucose(value: number, unit: GlucoseUnit): string {
  return `${glucoseValueText(value, unit)} ${unit}`;
}

/** Date and time are validated as wall-clock time in `timeZone` (the record's zone). */
export function glucoseSchema(timeZone: string, now: () => number = Date.now) {
  return z
    .object({
      unit: z.enum(GLUCOSE_UNITS),
      value: z.string(),
      date: z.string(),
      time: z.string(),
    })
    .superRefine((data, ctx) => {
      if (parseGlucoseValue(data.value, data.unit) === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['value'],
          message: data.unit === 'mg/dL' ? MG_DL_MESSAGE : MMOL_L_MESSAGE,
        });
      }
      const issue = occurredAtIssue(data.date, data.time, timeZone, now());
      if (issue) ctx.addIssue({ code: 'custom', path: [issue.field], message: issue.message });
    });
}

export type GlucoseFormValues = z.infer<ReturnType<typeof glucoseSchema>>;

export interface GlucoseInput {
  occurred_at: string;
  time_zone: string;
  value: number;
  unit: GlucoseUnit;
}

/** Converts validated form values to the API payload. `timeZone` is the zone the date and time are in. */
export function toGlucoseInput(values: GlucoseFormValues, timeZone: string): GlucoseInput {
  const value = parseGlucoseValue(values.value, values.unit);
  if (value === null) throw new Error('Invalid glucose value');
  return {
    occurred_at: combineDateTime(values.date, values.time, timeZone),
    time_zone: timeZone,
    value,
    unit: values.unit,
  };
}
