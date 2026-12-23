import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getSupabase } from '../../lib/supabase';
import type { Enums, Tables } from '../../lib/database.types';

export type GlucoseUnit = Enums<'glucose_unit'>;
/** The dashboard periods that can be saved; a custom date range cannot. */
export type DashboardPeriod = Enums<'dashboard_period'>;
export type UserSettings = Tables<'user_settings'>;

const SETTINGS_KEY = ['settings'] as const;
const DEFAULT_UNIT: GlucoseUnit = 'mg/dL';

/**
 * Loads the user's settings. The user is created manually, so on first login
 * there is no row: upsert the defaults (user_id defaults to auth.uid()).
 */
export function useSettings() {
  return useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: async (): Promise<UserSettings> => {
      const supabase = getSupabase();
      const existing = await supabase.from('user_settings').select('*').maybeSingle();
      if (existing.error) throw existing.error;
      if (existing.data) return existing.data;

      const created = await supabase
        .from('user_settings')
        .upsert({ glucose_unit: DEFAULT_UNIT }, { onConflict: 'user_id' })
        .select('*')
        .single();
      if (created.error) throw created.error;
      return created.data;
    },
  });
}

/** Changes the default unit for NEW readings. Existing readings keep their own unit. */
export function useUpdateGlucoseUnit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (glucose_unit: GlucoseUnit): Promise<UserSettings> => {
      const { data, error } = await getSupabase()
        .from('user_settings')
        .upsert({ glucose_unit }, { onConflict: 'user_id' })
        .select('*')
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(SETTINGS_KEY, data);
    },
  });
}

/** Saves the dashboard period on the account, for the next time the app is opened on any device. */
export function useUpdateDashboardPeriod() {
  const queryClient = useQueryClient();
  return useMutation({
    // Same scope = one at a time, so quick changes are saved in the order they were made.
    scope: { id: 'dashboard-period' },
    mutationFn: async (dashboard_period: DashboardPeriod): Promise<UserSettings> => {
      const { data, error } = await getSupabase()
        .from('user_settings')
        .upsert({ dashboard_period }, { onConflict: 'user_id' })
        .select('*')
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: ({ user_id, dashboard_period }) => {
      // Only update this account's loaded settings: a save can finish after logging out, when the
      // cache is empty or holds the next account's.
      queryClient.setQueryData<UserSettings>(SETTINGS_KEY, (settings) =>
        settings?.user_id === user_id ? { ...settings, dashboard_period } : settings,
      );
    },
  });
}
