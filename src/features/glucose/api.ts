import { getSupabase } from '../../lib/supabase';
import { cursorFilter, toPage, type Cursor, type Page } from '../../lib/keyset';
import { PAGE_SIZE } from '../../lib/limits';
import type { Tables } from '../../lib/database.types';
import type { GlucoseInput } from './schema';

export type GlucoseReading = Pick<
  Tables<'glucose_readings'>,
  'id' | 'occurred_at' | 'time_zone' | 'value' | 'unit'
>;

const COLUMNS = 'id, occurred_at, time_zone, value, unit';

export async function listGlucose(cursor: Cursor | null): Promise<Page<GlucoseReading>> {
  let query = getSupabase()
    .from('glucose_readings')
    .select(COLUMNS)
    .order('occurred_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (cursor) query = query.or(cursorFilter(cursor));
  const { data, error } = await query;
  if (error) throw error;
  return toPage(data);
}

/** Resolves to null when the reading does not exist (or is not yours). */
export async function getGlucose(id: string): Promise<GlucoseReading | null> {
  const { data, error } = await getSupabase()
    .from('glucose_readings')
    .select(COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function createGlucose(input: GlucoseInput): Promise<GlucoseReading> {
  const { data, error } = await getSupabase()
    .from('glucose_readings')
    .insert(input)
    .select(COLUMNS)
    .single();
  if (error) throw error;
  return data;
}

export async function updateGlucose(id: string, input: GlucoseInput): Promise<GlucoseReading> {
  const { data, error } = await getSupabase()
    .from('glucose_readings')
    .update(input)
    .eq('id', id)
    .select(COLUMNS)
    .single();
  if (error) throw error;
  return data;
}

export async function removeGlucose(id: string): Promise<void> {
  const { error } = await getSupabase().from('glucose_readings').delete().eq('id', id);
  if (error) throw error;
}
