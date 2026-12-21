import { PAGE, fetchAll } from '../../lib/fetchAll';
import { cursorFilter } from '../../lib/keyset';
import { getSupabase } from '../../lib/supabase';
import type { GlucoseReading } from '../glucose/api';
import type { InsulinInjection } from '../insulin/api';
import type { Meal } from '../meals/api';

const GLUCOSE_COLUMNS = 'id, occurred_at, time_zone, value, unit';
const INSULIN_COLUMNS = 'id, occurred_at, time_zone, units';
const MEAL_COLUMNS =
  'id, occurred_at, time_zone, category, description, carbs_g, protein_g, fat_g, kcal, nutrition_source';

export interface DayRange {
  /** Inclusive UTC ISO start. */
  start: string;
  /** Exclusive UTC ISO end. */
  end: string;
}

export async function fetchLatestGlucose(): Promise<GlucoseReading | null> {
  const { data, error } = await getSupabase()
    .from('glucose_readings')
    .select(GLUCOSE_COLUMNS)
    .order('occurred_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchLatestInsulin(): Promise<InsulinInjection | null> {
  const { data, error } = await getSupabase()
    .from('insulin_injections')
    .select(INSULIN_COLUMNS)
    .order('occurred_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchGlucoseInRange({ start, end }: DayRange): Promise<GlucoseReading[]> {
  return fetchAll<GlucoseReading>((after) => {
    const query = getSupabase()
      .from('glucose_readings')
      .select(GLUCOSE_COLUMNS)
      .gte('occurred_at', start)
      .lt('occurred_at', end)
      .order('occurred_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(PAGE);
    return after ? query.or(cursorFilter(after)) : query;
  });
}

export async function fetchInsulinInRange({ start, end }: DayRange): Promise<InsulinInjection[]> {
  return fetchAll<InsulinInjection>((after) => {
    const query = getSupabase()
      .from('insulin_injections')
      .select(INSULIN_COLUMNS)
      .gte('occurred_at', start)
      .lt('occurred_at', end)
      .order('occurred_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(PAGE);
    return after ? query.or(cursorFilter(after)) : query;
  });
}

export async function fetchMealsInRange({ start, end }: DayRange): Promise<Meal[]> {
  return fetchAll<Meal>((after) => {
    const query = getSupabase()
      .from('meals')
      .select(MEAL_COLUMNS)
      .gte('occurred_at', start)
      .lt('occurred_at', end)
      .order('occurred_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(PAGE);
    return after ? query.or(cursorFilter(after)) : query;
  });
}
