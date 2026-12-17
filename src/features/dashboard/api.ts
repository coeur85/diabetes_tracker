import { getSupabase } from '../../lib/supabase';
import type { GlucoseReading } from '../glucose/api';
import type { InsulinInjection } from '../insulin/api';
import type { Meal } from '../meals/api';

const GLUCOSE_COLUMNS = 'id, occurred_at, time_zone, value, unit';
const INSULIN_COLUMNS = 'id, occurred_at, time_zone, units';
const MEAL_COLUMNS = 'id, occurred_at, time_zone, category, description';

/** A day holds far fewer entries than this; the cap only guards against runaway data. */
const DAY_LIMIT = 500;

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
  const { data, error } = await getSupabase()
    .from('glucose_readings')
    .select(GLUCOSE_COLUMNS)
    .gte('occurred_at', start)
    .lt('occurred_at', end)
    .order('occurred_at', { ascending: false })
    .limit(DAY_LIMIT);
  if (error) throw error;
  return data;
}

export async function fetchInsulinInRange({ start, end }: DayRange): Promise<InsulinInjection[]> {
  const { data, error } = await getSupabase()
    .from('insulin_injections')
    .select(INSULIN_COLUMNS)
    .gte('occurred_at', start)
    .lt('occurred_at', end)
    .order('occurred_at', { ascending: false })
    .limit(DAY_LIMIT);
  if (error) throw error;
  return data;
}

export async function fetchMealsInRange({ start, end }: DayRange): Promise<Meal[]> {
  const { data, error } = await getSupabase()
    .from('meals')
    .select(MEAL_COLUMNS)
    .gte('occurred_at', start)
    .lt('occurred_at', end)
    .order('occurred_at', { ascending: false })
    .limit(DAY_LIMIT);
  if (error) throw error;
  return data;
}
