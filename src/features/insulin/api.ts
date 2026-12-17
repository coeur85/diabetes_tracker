import { getSupabase } from '../../lib/supabase';
import { cursorFilter, toPage, type Cursor, type Page } from '../../lib/keyset';
import { PAGE_SIZE } from '../../lib/limits';
import type { Tables } from '../../lib/database.types';
import type { InsulinInput } from './schema';

export type InsulinInjection = Pick<
  Tables<'insulin_injections'>,
  'id' | 'occurred_at' | 'time_zone' | 'units'
>;

const COLUMNS = 'id, occurred_at, time_zone, units';

export async function listInsulin(cursor: Cursor | null): Promise<Page<InsulinInjection>> {
  let query = getSupabase()
    .from('insulin_injections')
    .select(COLUMNS)
    .order('occurred_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (cursor) query = query.or(cursorFilter(cursor));
  const { data, error } = await query;
  if (error) throw error;
  return toPage(data);
}

/** Resolves to null when the injection does not exist (or is not yours). */
export async function getInsulin(id: string): Promise<InsulinInjection | null> {
  const { data, error } = await getSupabase()
    .from('insulin_injections')
    .select(COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function createInsulin(input: InsulinInput): Promise<InsulinInjection> {
  const { data, error } = await getSupabase()
    .from('insulin_injections')
    .insert(input)
    .select(COLUMNS)
    .single();
  if (error) throw error;
  return data;
}

export async function updateInsulin(id: string, input: InsulinInput): Promise<InsulinInjection> {
  const { data, error } = await getSupabase()
    .from('insulin_injections')
    .update(input)
    .eq('id', id)
    .select(COLUMNS)
    .single();
  if (error) throw error;
  return data;
}

export async function removeInsulin(id: string): Promise<void> {
  const { error } = await getSupabase().from('insulin_injections').delete().eq('id', id);
  if (error) throw error;
}
