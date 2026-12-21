import { PAGE, fetchAll } from '../../lib/fetchAll';
import { cursorFilter } from '../../lib/keyset';
import { getSupabase } from '../../lib/supabase';
import type { GlucoseReading } from '../glucose/api';
import type { InsulinInjection } from '../insulin/api';
import type { Meal } from '../meals/api';
import type { ReportData, ReportTypes } from './report';

const GLUCOSE_COLUMNS = 'id, occurred_at, time_zone, value, unit';
const INSULIN_COLUMNS = 'id, occurred_at, time_zone, units';
const MEAL_COLUMNS =
  'id, occurred_at, time_zone, category, description, carbs_g, protein_g, fat_g, kcal, nutrition_source';

export interface ReportRange {
  /** Inclusive UTC ISO start. */
  start: string;
  /** Exclusive UTC ISO end. */
  end: string;
}

async function fetchGlucose({ start, end }: ReportRange): Promise<GlucoseReading[]> {
  return fetchAll<GlucoseReading>((after) => {
    const query = getSupabase()
      .from('glucose_readings')
      .select(GLUCOSE_COLUMNS)
      .gte('occurred_at', start)
      .lt('occurred_at', end)
      .order('occurred_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(PAGE);
    return after ? query.or(cursorFilter(after, true)) : query;
  });
}

async function fetchInsulin({ start, end }: ReportRange): Promise<InsulinInjection[]> {
  return fetchAll<InsulinInjection>((after) => {
    const query = getSupabase()
      .from('insulin_injections')
      .select(INSULIN_COLUMNS)
      .gte('occurred_at', start)
      .lt('occurred_at', end)
      .order('occurred_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(PAGE);
    return after ? query.or(cursorFilter(after, true)) : query;
  });
}

async function fetchMeals({ start, end }: ReportRange): Promise<Meal[]> {
  return fetchAll<Meal>((after) => {
    const query = getSupabase()
      .from('meals')
      .select(MEAL_COLUMNS)
      .gte('occurred_at', start)
      .lt('occurred_at', end)
      .order('occurred_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(PAGE);
    return after ? query.or(cursorFilter(after, true)) : query;
  });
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
