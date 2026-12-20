import { getSupabase } from '../../lib/supabase';
import { cursorFilter, toPage, type Cursor, type Page } from '../../lib/keyset';
import { PAGE_SIZE } from '../../lib/limits';
import type { Tables } from '../../lib/database.types';
import type { MealInput, MealUpdate } from './schema';

export type Meal = Pick<
  Tables<'meals'>,
  | 'id'
  | 'occurred_at'
  | 'time_zone'
  | 'category'
  | 'description'
  | 'carbs_g'
  | 'protein_g'
  | 'fat_g'
  | 'kcal'
  | 'nutrition_source'
>;

const COLUMNS =
  'id, occurred_at, time_zone, category, description, carbs_g, protein_g, fat_g, kcal, nutrition_source';

export async function listMeals(cursor: Cursor | null): Promise<Page<Meal>> {
  let query = getSupabase()
    .from('meals')
    .select(COLUMNS)
    .order('occurred_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (cursor) query = query.or(cursorFilter(cursor));
  const { data, error } = await query;
  if (error) throw error;
  return toPage(data);
}

/** Resolves to null when the meal does not exist (or is not yours). */
export async function getMeal(id: string): Promise<Meal | null> {
  const { data, error } = await getSupabase()
    .from('meals')
    .select(COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function createMeal(input: MealInput): Promise<Meal> {
  const { data, error } = await getSupabase().from('meals').insert(input).select(COLUMNS).single();
  if (error) throw error;
  return data;
}

export async function updateMeal(id: string, input: MealUpdate): Promise<Meal> {
  const { data, error } = await getSupabase()
    .from('meals')
    .update(input)
    .eq('id', id)
    .select(COLUMNS)
    .single();
  if (error) throw error;
  return data;
}

export async function removeMeal(id: string): Promise<void> {
  const { error } = await getSupabase().from('meals').delete().eq('id', id);
  if (error) throw error;
}
