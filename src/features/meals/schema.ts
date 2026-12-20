import { z } from 'zod';
import { combineDateTime } from '../../lib/datetime';
import type { Enums } from '../../lib/database.types';
import {
  KCAL_MAX,
  KCAL_MIN,
  MEAL_DESCRIPTION_MAX,
  MEAL_DESCRIPTION_MIN,
  NUTRITION_GRAMS_MAX,
  NUTRITION_GRAMS_MIN,
} from '../../lib/limits';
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

export const NUTRITION_SOURCES = [
  'estimated',
  'manual',
] as const satisfies readonly NutritionSource[];
export type NutritionSource = Enums<'nutrition_source'>;

export const GRAMS_MESSAGE = `Enter grams between ${NUTRITION_GRAMS_MIN} and ${NUTRITION_GRAMS_MAX}`;
export const KCAL_MESSAGE = `Enter whole kcal between ${KCAL_MIN} and ${KCAL_MAX}`;

/**
 * Parses typed grams (a comma is accepted as the decimal separator), rounded to one decimal.
 * Returns null for blank text or anything that is not a non-negative number within the limits.
 */
export function parseGrams(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const n = Math.round(Number(normalized) * 10) / 10;
  return n >= NUTRITION_GRAMS_MIN && n <= NUTRITION_GRAMS_MAX ? n : null;
}

/** Parses typed kcal. Returns null for blank text or anything but a whole number within the limits. */
export function parseKcal(text: string): number | null {
  const normalized = text.trim();
  if (!/^\d+$/.test(normalized)) return null;
  const n = Number(normalized);
  return n >= KCAL_MIN && n <= KCAL_MAX ? n : null;
}

/** A stored nutrition number as typed back into the form ('' when not set). */
export function nutritionText(value: number | null): string {
  return value === null ? '' : String(value);
}

/** True when the meal has at least one nutrition value. */
export function hasNutrition(meal: {
  carbs_g: number | null;
  protein_g: number | null;
  fat_g: number | null;
  kcal: number | null;
}): boolean {
  return (
    meal.carbs_g !== null || meal.protein_g !== null || meal.fat_g !== null || meal.kcal !== null
  );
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
      carbs: z.string(),
      protein: z.string(),
      fat: z.string(),
      kcal: z.string(),
      nutritionSource: z.enum(NUTRITION_SOURCES).nullable(),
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
      for (const field of ['carbs', 'protein', 'fat'] as const) {
        if (data[field].trim() !== '' && parseGrams(data[field]) === null) {
          ctx.addIssue({ code: 'custom', path: [field], message: GRAMS_MESSAGE });
        }
      }
      if (data.kcal.trim() !== '' && parseKcal(data.kcal) === null) {
        ctx.addIssue({ code: 'custom', path: ['kcal'], message: KCAL_MESSAGE });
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
  carbs_g: number | null;
  protein_g: number | null;
  fat_g: number | null;
  kcal: number | null;
  nutrition_source: NutritionSource | null;
}

const NUTRITION_KEYS = ['carbs_g', 'protein_g', 'fat_g', 'kcal', 'nutrition_source'] as const;
type NutritionKey = (typeof NUTRITION_KEYS)[number];

/** An update that may leave the stored nutrition as it is. */
export type MealUpdate = Omit<MealInput, NutritionKey> & Partial<Pick<MealInput, NutritionKey>>;

/**
 * Drops the nutrition from an update when the form left it as loaded, so saving another change
 * (category, time, description) never overwrites nutrition saved meanwhile from another session.
 */
export function keepUntouchedNutrition(
  input: MealInput,
  loaded: Pick<MealInput, NutritionKey>,
): MealUpdate {
  if (NUTRITION_KEYS.some((key) => input[key] !== loaded[key])) return input;
  const update: MealUpdate = { ...input };
  for (const key of NUTRITION_KEYS) delete update[key];
  return update;
}

export function toMealInput(values: MealFormValues, timeZone: string): MealInput {
  const carbs_g = parseGrams(values.carbs);
  const protein_g = parseGrams(values.protein);
  const fat_g = parseGrams(values.fat);
  const kcal = parseKcal(values.kcal);
  const any = carbs_g !== null || protein_g !== null || fat_g !== null || kcal !== null;
  return {
    occurred_at: combineDateTime(values.date, values.time, timeZone),
    time_zone: timeZone,
    category: values.category,
    description: values.description.trim(),
    carbs_g,
    protein_g,
    fat_g,
    kcal,
    // The database requires a source exactly when a value is set.
    nutrition_source: any ? (values.nutritionSource ?? 'manual') : null,
  };
}

interface NutritionFields {
  carbs_g: number | null;
  protein_g: number | null;
  fat_g: number | null;
  kcal: number | null;
  nutrition_source: NutritionSource | null;
}

/** Accessible text for a meal's nutrition, e.g. "estimated carbs 45 g, protein 20 g, fat 12 g, 520 kcal" ('' when none). */
export function nutritionLabel(meal: NutritionFields): string {
  const parts = [
    meal.carbs_g !== null ? `carbs ${meal.carbs_g} g` : null,
    meal.protein_g !== null ? `protein ${meal.protein_g} g` : null,
    meal.fat_g !== null ? `fat ${meal.fat_g} g` : null,
    meal.kcal !== null ? `${meal.kcal} kcal` : null,
  ].filter((p): p is string => p !== null);
  if (parts.length === 0) return '';
  return `${meal.nutrition_source === 'estimated' ? 'estimated ' : ''}${parts.join(', ')}`;
}
