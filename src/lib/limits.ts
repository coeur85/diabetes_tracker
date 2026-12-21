/**
 * Single source of the validation limits. These mirror the database
 * (glucose_value_range, insulin_injections_units_range, the meals description and nutrition
 * checks and the occurred_at trigger).
 */
export const MG_DL_MIN = 10;
export const MG_DL_MAX = 1000;
export const MMOL_L_MIN = 0.5;
export const MMOL_L_MAX = 55.5;

export const MEAL_DESCRIPTION_MIN = 1;
export const MEAL_DESCRIPTION_MAX = 500;
/** Show the character counter once the description reaches this length. */
export const MEAL_DESCRIPTION_COUNTER_FROM = 400;

/** Entries may be at most this far in the future (clock skew). */
export const FUTURE_TOLERANCE_MINUTES = 10;
export const FUTURE_TOLERANCE_MS = FUTURE_TOLERANCE_MINUTES * 60_000;

/** Earliest allowed date for any record. */
export const EARLIEST_DATE = '2000-01-01';

/** Records per page in the history lists. */
export const PAGE_SIZE = 30;

/** Whole insulin units per injection. Mirrors insulin_injections_units_range. */
export const INSULIN_UNITS_MIN = 1;
export const INSULIN_UNITS_MAX = 100;

/** Meal nutrition, in grams (stored to one decimal place) and whole kcal. Mirrors meals_*_range. */
export const NUTRITION_GRAMS_MIN = 0;
export const NUTRITION_GRAMS_MAX = 1000;
export const KCAL_MIN = 0;
export const KCAL_MAX = 10000;
