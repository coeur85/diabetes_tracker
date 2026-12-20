import { combineDateTime, zonedDateParts } from '../../lib/datetime';
import type { GlucoseReading } from '../glucose/api';
import { glucoseValueText, type GlucoseUnit } from '../glucose/schema';
import type { InsulinInjection } from '../insulin/api';
import type { Meal } from '../meals/api';
import { MEAL_CATEGORIES, MEAL_CATEGORY_LABELS, hasNutrition, mealItems } from '../meals/schema';
import { mergeActivity, type ActivityItem } from '../dashboard/hooks';

export type ReportType = 'glucose' | 'insulin' | 'meals';
export const REPORT_TYPES: readonly ReportType[] = ['glucose', 'insulin', 'meals'];

export interface ReportTypes {
  glucose: boolean;
  insulin: boolean;
  meals: boolean;
}

export interface ReportData {
  glucose: GlucoseReading[];
  insulin: InsulinInjection[];
  meals: Meal[];
}

/** Non-breaking space (keeps a label and its value on one line in the PDF). */
const NBSP = ' ';
const MS_PER_DAY = 86_400_000;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Low glucose thresholds, per unit. */
const LOW_MG_DL = 70;
const LOW_MMOL_L = 3.9;

function parseDate(date: string): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new Error('Invalid date');
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** UTC ISO start (inclusive) and end (exclusive) of the whole local days from..to in `timeZone`. */
export function reportRange(
  from: string,
  to: string,
  timeZone: string,
): { start: string; end: string } {
  const [y, m, d] = parseDate(to);
  const dayAfter = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  return {
    start: combineDateTime(from, '00:00', timeZone),
    end: combineDateTime(dayAfter, '00:00', timeZone),
  };
}

/** Number of calendar days from..to inclusive. */
export function daysInRange(from: string, to: string): number {
  const [fy, fm, fd] = parseDate(from);
  const [ty, tm, td] = parseDate(to);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / MS_PER_DAY) + 1;
}

/** "1 – 7 December 2026", "28 November – 4 December 2026", "30 December 2026 – 2 January 2027". */
export function formatRangeLabel(from: string, to: string): string {
  const [fy, fm, fd] = parseDate(from);
  const [ty, tm, td] = parseDate(to);
  const month = (m: number) => MONTHS[m - 1] ?? '';
  if (from === to) return `${fd} ${month(fm)} ${fy}`;
  if (fy !== ty) return `${fd} ${month(fm)} ${fy} – ${td} ${month(tm)} ${ty}`;
  if (fm !== tm) return `${fd} ${month(fm)} – ${td} ${month(tm)} ${ty}`;
  return `${fd} – ${td} ${month(tm)} ${ty}`;
}

/** "1 – 7 December 2026 · 7 days". */
export function formatRangeWithDays(from: string, to: string): string {
  return `${formatRangeLabel(from, to)} · ${plural(daysInRange(from, to), 'day', 'days')}`;
}

/** "diabetes-report-2026-12-01-to-2026-12-07.pdf". */
export function reportFileName(from: string, to: string): string {
  return `diabetes-report-${from}-to-${to}.pdf`;
}

/** "Tuesday 1 December 2026" for a YYYY-MM-DD date. */
export function formatDayHeading(date: string): string {
  const [y, m, d] = parseDate(date);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? '';
  return `${weekday} ${d} ${MONTHS[m - 1] ?? ''} ${y}`;
}

/** "18 December 2026, 14:20" in `timeZone`. */
export function formatGenerated(at: Date, timeZone: string): string {
  const { date, time } = zonedDateParts(at.toISOString(), timeZone);
  const [y, m, d] = parseDate(date);
  return `${d} ${MONTHS[m - 1] ?? ''} ${y}, ${time}`;
}

/** Labels of the included types in display order. */
export function includedTypes(types: ReportTypes): ReportType[] {
  return REPORT_TYPES.filter((t) => types[t]);
}

export function isLowGlucose(value: number, unit: GlucoseUnit): boolean {
  return unit === 'mg/dL' ? value < LOW_MG_DL : value < LOW_MMOL_L;
}

// ---- Summaries -------------------------------------------------------------------------------

export interface GlucoseSummary {
  count: number;
  /** Readings in `unit`; the average and range cover only these. */
  unitCount: number;
  /** The unit with more readings (tie: mg/dL). Null when there are no readings. */
  unit: GlucoseUnit | null;
  /** Average of the readings in `unit`, formatted for that unit. */
  average: string | null;
  /** e.g. "64–221" */
  range: string | null;
  /** Readings in the other unit, never converted. */
  other: { unit: GlucoseUnit; count: number; average: string } | null;
}

function averageOf(values: number[], unit: GlucoseUnit): string {
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  // Round like the display: whole for mg/dL, one decimal for mmol/L.
  return glucoseValueText(unit === 'mg/dL' ? Math.round(avg) : Math.round(avg * 10) / 10, unit);
}

export function summarizeGlucose(readings: readonly GlucoseReading[]): GlucoseSummary {
  const mg = readings.filter((r) => r.unit === 'mg/dL').map((r) => r.value);
  const mmol = readings.filter((r) => r.unit === 'mmol/L').map((r) => r.value);
  if (readings.length === 0) {
    return { count: 0, unitCount: 0, unit: null, average: null, range: null, other: null };
  }
  const primary: GlucoseUnit = mmol.length > mg.length ? 'mmol/L' : 'mg/dL';
  const primaryValues = primary === 'mg/dL' ? mg : mmol;
  const otherUnit: GlucoseUnit = primary === 'mg/dL' ? 'mmol/L' : 'mg/dL';
  const otherValues = primary === 'mg/dL' ? mmol : mg;
  return {
    count: readings.length,
    unitCount: primaryValues.length,
    unit: primary,
    average: averageOf(primaryValues, primary),
    range: `${glucoseValueText(Math.min(...primaryValues), primary)}–${glucoseValueText(
      Math.max(...primaryValues),
      primary,
    )}`,
    other:
      otherValues.length > 0
        ? {
            unit: otherUnit,
            count: otherValues.length,
            average: averageOf(otherValues, otherUnit),
          }
        : null,
  };
}

export interface InsulinSummary {
  count: number;
  totalUnits: number;
  /** Total divided by the days in the range, one decimal. */
  perDay: string;
}

export function summarizeInsulin(
  injections: readonly InsulinInjection[],
  days: number,
): InsulinSummary {
  const totalUnits = injections.reduce((sum, i) => sum + (i.units ?? 0), 0);
  return {
    count: injections.length,
    totalUnits,
    perDay: (totalUnits / Math.max(days, 1)).toFixed(1),
  };
}

/**
 * Marks an AI-estimated nutrition value. A plain "~" rather than "≈": the PDF uses standard Helvetica,
 * which has no glyph for "≈".
 */
export const ESTIMATE_MARK = '~';

type NutritionMeal = Pick<Meal, 'carbs_g' | 'protein_g' | 'fat_g' | 'kcal' | 'nutrition_source'>;

/** "45", "12.5": at most one decimal, no trailing ".0". */
function formatNumber(value: number): string {
  return String(Math.round(value * 10) / 10);
}

function formatKcal(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export interface MealsSummary {
  count: number;
  /** e.g. "Breakfast 7 · Lunch 7", in category order, non-zero only. */
  categories: string;
  /** Period totals over the meals that have each value; null when no meal has nutrition. */
  nutrition: {
    /** "Carbs 320 g · Protein 140 g · Fat 90 g · 5,200 kcal"; estimated totals carry the mark. */
    totals: string;
    /** Meals with at least one nutrition value. */
    mealsWithNutrition: number;
    /** Any contributing value was estimated. */
    estimated: boolean;
  } | null;
}

function summarizeNutrition(meals: readonly Meal[]): MealsSummary['nutrition'] {
  const withNutrition = meals.filter(hasNutrition);
  if (withNutrition.length === 0) return null;
  const estimated = withNutrition.some((m) => m.nutrition_source === 'estimated');
  const mark = estimated ? ESTIMATE_MARK : '';
  const total = (pick: (m: Meal) => number | null): number | null => {
    const values = meals.map(pick).filter((v): v is number => v !== null);
    return values.length > 0 ? values.reduce((a, b) => a + b, 0) : null;
  };
  const carbs = total((m) => m.carbs_g);
  const protein = total((m) => m.protein_g);
  const fat = total((m) => m.fat_g);
  const kcal = total((m) => m.kcal);
  const parts = [
    carbs !== null ? `Carbs ${mark}${formatNumber(carbs)} g` : null,
    protein !== null ? `Protein ${mark}${formatNumber(protein)} g` : null,
    fat !== null ? `Fat ${mark}${formatNumber(fat)} g` : null,
    kcal !== null ? `${mark}${formatKcal(kcal)} kcal` : null,
  ]
    .filter((p): p is string => p !== null)
    // Non-breaking spaces keep each label with its value when the card wraps the line.
    .map((p) => p.replaceAll(' ', NBSP));
  return { totals: parts.join(' · '), mealsWithNutrition: withNutrition.length, estimated };
}

export function summarizeMeals(meals: readonly Meal[]): MealsSummary {
  const categories = MEAL_CATEGORIES.map(
    (c) => [MEAL_CATEGORY_LABELS[c], meals.filter((m) => m.category === c).length] as const,
  )
    .filter(([, n]) => n > 0)
    .map(([label, n]) => `${label} ${n}`)
    .join(' · ');
  return { count: meals.length, categories, nutrition: summarizeNutrition(meals) };
}

/** Lines of text for each summary card. */
export interface SummaryCard {
  type: ReportType;
  title: string;
  /** Big number, then its small label: "147" + "mg/dL average". */
  big: string;
  bigLabel: string;
  lines: string[];
}

export function buildSummaryCards(
  data: ReportData,
  types: ReportTypes,
  days: number,
): SummaryCard[] {
  const cards: SummaryCard[] = [];
  if (types.glucose) {
    const g = summarizeGlucose(data.glucose);
    const lines: string[] = [];
    if (g.unit && g.average && g.range) {
      lines.push(`${plural(g.unitCount, 'reading', 'readings')} · range ${g.range} ${g.unit}`);
      if (g.other) {
        lines.push(
          `+ ${plural(g.other.count, 'reading', 'readings')} in ${g.other.unit} (avg ${g.other.average}), not converted`,
        );
      }
      cards.push({
        type: 'glucose',
        title: 'Glucose',
        big: g.average,
        bigLabel: `${g.unit} average`,
        lines,
      });
    } else {
      cards.push({ type: 'glucose', title: 'Glucose', big: '0', bigLabel: 'readings', lines });
    }
  }
  if (types.insulin) {
    const i = summarizeInsulin(data.insulin, days);
    cards.push({
      type: 'insulin',
      title: 'Insulin',
      big: String(i.totalUnits),
      bigLabel: i.totalUnits === 1 ? 'unit total' : 'units total',
      lines: [
        `${plural(i.count, 'injection', 'injections')} · ${i.perDay} units per day on average`,
      ],
    });
  }
  if (types.meals) {
    const m = summarizeMeals(data.meals);
    const lines = m.categories ? [m.categories] : [];
    if (m.nutrition) {
      lines.push(m.nutrition.totals);
      if (m.nutrition.mealsWithNutrition < m.count) {
        lines.push(`Nutrition from ${m.nutrition.mealsWithNutrition} of ${m.count} meals`);
      }
    }
    cards.push({
      type: 'meals',
      title: 'Meals',
      big: String(m.count),
      bigLabel: m.count === 1 ? 'meal' : 'meals',
      lines,
    });
  }
  return cards;
}

// ---- Daily log -------------------------------------------------------------------------------

export interface LogEntry {
  id: string;
  kind: 'glucose' | 'insulin' | 'meal';
  /** HH:mm in the record's own zone. */
  time: string;
  glucose?: { value: string; unit: GlucoseUnit; low: boolean };
  /** "7 units", "1 unit" or "—". */
  insulin?: string;
  meal?: { category: string; items: string; nutrition?: MealNutrition };
}

/** Formatted nutrition values for one meal; null when not set. Estimated values carry ESTIMATE_MARK. */
export interface MealNutrition {
  carbs: string | null;
  protein: string | null;
  fat: string | null;
  kcal: string | null;
  estimated: boolean;
}

function mealNutrition(meal: NutritionMeal): MealNutrition | undefined {
  if (!hasNutrition(meal)) return undefined;
  const estimated = meal.nutrition_source === 'estimated';
  const mark = estimated ? ESTIMATE_MARK : '';
  const fmt = (v: number | null, format: (n: number) => string) =>
    v === null ? null : `${mark}${format(v)}`;
  return {
    carbs: fmt(meal.carbs_g, formatNumber),
    protein: fmt(meal.protein_g, formatNumber),
    fat: fmt(meal.fat_g, formatNumber),
    kcal: fmt(meal.kcal, (n) => String(Math.round(n))),
    estimated,
  };
}

export interface DayGroup {
  /** YYYY-MM-DD in the records' own zones. */
  date: string;
  heading: string;
  /** e.g. "4 readings · 24 units · 4 meals" */
  counts: string;
  entries: LogEntry[];
}

function nutritionProp(meal: NutritionMeal): { nutrition?: MealNutrition } {
  const nutrition = mealNutrition(meal);
  return nutrition ? { nutrition } : {};
}

function toEntry(item: ActivityItem): { date: string; entry: LogEntry } {
  const { date, time } = zonedDateParts(item.occurred_at, item.time_zone);
  const base = { id: item.id, time };
  switch (item.kind) {
    case 'glucose':
      return {
        date,
        entry: {
          ...base,
          kind: 'glucose',
          glucose: {
            value: glucoseValueText(item.value, item.unit),
            unit: item.unit,
            low: isLowGlucose(item.value, item.unit),
          },
        },
      };
    case 'insulin':
      return {
        date,
        entry: {
          ...base,
          kind: 'insulin',
          insulin: item.units === null ? '—' : plural(item.units, 'unit', 'units'),
        },
      };
    case 'meal':
      return {
        date,
        entry: {
          ...base,
          kind: 'meal',
          meal: {
            category: MEAL_CATEGORY_LABELS[item.category],
            items: mealItems(item.description).join(', '),
            ...nutritionProp(item),
          },
        },
      };
  }
}

/** Groups records by calendar day in their own zone: days ascending, entries oldest first. Empty days are omitted. */
export function buildDayGroups(data: ReportData, types: ReportTypes): DayGroup[] {
  const items = mergeActivity(
    types.glucose ? data.glucose : [],
    types.insulin ? data.insulin : [],
    types.meals ? data.meals : [],
  );
  const byDate = new Map<string, { items: ActivityItem[]; entries: LogEntry[] }>();
  for (const item of items) {
    const { date, entry } = toEntry(item);
    const group = byDate.get(date) ?? { items: [], entries: [] };
    group.items.push(item);
    group.entries.push(entry);
    byDate.set(date, group);
  }
  return [...byDate.keys()].sort().map((date) => {
    const group = byDate.get(date)!;
    const parts: string[] = [];
    if (types.glucose) {
      const n = group.items.filter((i) => i.kind === 'glucose').length;
      parts.push(plural(n, 'reading', 'readings'));
    }
    if (types.insulin) {
      const injections = group.items.filter((i) => i.kind === 'insulin');
      const units = injections.reduce((s, i) => s + (i.kind === 'insulin' ? (i.units ?? 0) : 0), 0);
      parts.push(plural(units, 'unit', 'units'));
    }
    if (types.meals) {
      const n = group.items.filter((i) => i.kind === 'meal').length;
      parts.push(plural(n, 'meal', 'meals'));
    }
    return {
      date,
      heading: formatDayHeading(date),
      counts: parts.join(' · '),
      entries: group.entries,
    };
  });
}

export function hasRecords(data: ReportData, types: ReportTypes): boolean {
  return (
    (types.glucose && data.glucose.length > 0) ||
    (types.insulin && data.insulin.length > 0) ||
    (types.meals && data.meals.length > 0)
  );
}

/** True when the report shows meals and at least one has a nutrition value. */
export function reportHasNutrition(data: ReportData, types: ReportTypes): boolean {
  return types.meals && data.meals.some(hasNutrition);
}

/** True when the report shows any AI-estimated nutrition value. */
export function reportHasEstimates(data: ReportData, types: ReportTypes): boolean {
  return (
    types.meals && data.meals.some((m) => hasNutrition(m) && m.nutrition_source === 'estimated')
  );
}

export const ESTIMATE_NOTE = `${ESTIMATE_MARK} marks nutrition estimated by AI from the meal description.`;
/** Shown whenever nutrition appears: unmarked values were edited by hand, which may have kept estimated numbers. */
export const NUTRITION_NOTE =
  'Unmarked nutrition was entered or edited by hand and may still include AI estimates. Check nutrition before using it for insulin doses.';

export const REPORT_NOTE =
  'Times are shown in the time zone each entry was recorded in. Glucose values are shown in the unit they were recorded in and are never converted.';

/** The note under the daily log: the advisory appears whenever the report shows nutrition. */
export function reportNote(data: ReportData, types: ReportTypes): string {
  if (!reportHasNutrition(data, types)) return REPORT_NOTE;
  const estimates = reportHasEstimates(data, types) ? `${ESTIMATE_NOTE} ` : '';
  return `${REPORT_NOTE} ${estimates}${NUTRITION_NOTE}`;
}
