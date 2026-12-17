import { z } from 'zod';
import { combineDateTime } from '../../lib/datetime';
import { MEAL_DESCRIPTION_MAX, MEAL_DESCRIPTION_MIN } from '../../lib/limits';
import { occurredAtIssue } from '../../lib/occurredAt';

export const MEAL_CATEGORIES = ['breakfast', 'lunch', 'dinner', 'snack', 'fourth_meal'] as const;
export type MealCategory = (typeof MEAL_CATEGORIES)[number];

export const MEAL_CATEGORY_LABELS: Record<MealCategory, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
  fourth_meal: 'Fourth meal',
};

/** The food items of a description: one per line, trimmed, blank lines dropped. */
export function mealItems(description: string): string[] {
  return description
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/** Accessible text for a meal: the items joined with commas, e.g. "Eggs, Apple, Toast". */
export function mealItemsText(description: string): string {
  return mealItems(description).join(', ');
}

export const DESCRIPTION_REQUIRED_MESSAGE = 'Describe the meal';
export const DESCRIPTION_TOO_LONG_MESSAGE = `Keep the description to ${MEAL_DESCRIPTION_MAX} characters or fewer`;

/** A sensible default from the wall-clock time ("HH:mm"): up to 10:30 breakfast, 15:00 lunch, 21:00 dinner, else snack. */
export function guessMealCategory(time: string): MealCategory {
  const [h, m] = time.split(':').map(Number) as [number, number];
  const minutes = h * 60 + m;
  if (minutes < 5 * 60) return 'snack';
  if (minutes <= 10 * 60 + 30) return 'breakfast';
  if (minutes <= 15 * 60) return 'lunch';
  if (minutes <= 21 * 60) return 'dinner';
  return 'snack';
}

/** Date and time are validated as wall-clock time in `timeZone` (the record's zone). */
export function mealSchema(timeZone: string, now: () => number = Date.now) {
  return z
    .object({
      category: z.enum(MEAL_CATEGORIES, { error: 'Choose a category' }),
      description: z.string(),
      date: z.string(),
      time: z.string(),
    })
    .superRefine((data, ctx) => {
      const length = data.description.trim().length;
      if (length < MEAL_DESCRIPTION_MIN) {
        ctx.addIssue({
          code: 'custom',
          path: ['description'],
          message: DESCRIPTION_REQUIRED_MESSAGE,
        });
      } else if (length > MEAL_DESCRIPTION_MAX) {
        ctx.addIssue({
          code: 'custom',
          path: ['description'],
          message: DESCRIPTION_TOO_LONG_MESSAGE,
        });
      }
      const issue = occurredAtIssue(data.date, data.time, timeZone, now());
      if (issue) ctx.addIssue({ code: 'custom', path: [issue.field], message: issue.message });
    });
}

export type MealFormValues = z.infer<ReturnType<typeof mealSchema>>;

export interface MealInput {
  occurred_at: string;
  time_zone: string;
  category: MealCategory;
  description: string;
}

export function toMealInput(values: MealFormValues, timeZone: string): MealInput {
  return {
    occurred_at: combineDateTime(values.date, values.time, timeZone),
    time_zone: timeZone,
    category: values.category,
    description: values.description.trim(),
  };
}
