import { getSupabase } from '../../lib/supabase';
import type { GlucoseReading } from '../glucose/api';
import type { InsulinInjection } from '../insulin/api';
import type { Meal } from '../meals/api';
import type { ReportData, ReportTypes } from './report';

const GLUCOSE_COLUMNS = 'id, occurred_at, time_zone, value, unit';
const INSULIN_COLUMNS = 'id, occurred_at, time_zone, units';
const MEAL_COLUMNS = 'id, occurred_at, time_zone, category, description';

/** PostgREST returns at most this many rows per request (supabase/config.toml max_rows). */
const PAGE = 1000;

export interface ReportRange {
  /** Inclusive UTC ISO start. */
  start: string;
  /** Exclusive UTC ISO end. */
  end: string;
}

/** Runs `fetchPage(from, to)` for consecutive row ranges until a page comes back short. */
async function fetchAll<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await fetchPage(from, from + PAGE - 1);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

async function fetchGlucose({ start, end }: ReportRange): Promise<GlucoseReading[]> {
  return fetchAll<GlucoseReading>((from, to) =>
    getSupabase()
      .from('glucose_readings')
      .select(GLUCOSE_COLUMNS)
      .gte('occurred_at', start)
      .lt('occurred_at', end)
      .order('occurred_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to),
  );
}

async function fetchInsulin({ start, end }: ReportRange): Promise<InsulinInjection[]> {
  return fetchAll<InsulinInjection>((from, to) =>
    getSupabase()
      .from('insulin_injections')
      .select(INSULIN_COLUMNS)
      .gte('occurred_at', start)
      .lt('occurred_at', end)
      .order('occurred_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to),
  );
}

async function fetchMeals({ start, end }: ReportRange): Promise<Meal[]> {
  return fetchAll<Meal>((from, to) =>
    getSupabase()
      .from('meals')
      .select(MEAL_COLUMNS)
      .gte('occurred_at', start)
      .lt('occurred_at', end)
      .order('occurred_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to),
  );
}

/** Every record of the ticked types in the range. Types that are not ticked are not fetched. */
export async function fetchReportData(range: ReportRange, types: ReportTypes): Promise<ReportData> {
  const [glucose, insulin, meals] = await Promise.all([
    types.glucose ? fetchGlucose(range) : [],
    types.insulin ? fetchInsulin(range) : [],
    types.meals ? fetchMeals(range) : [],
  ]);
  return { glucose, insulin, meals };
}
