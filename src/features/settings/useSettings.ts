import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { getSupabase } from '../../lib/supabase';
import type { Enums, Tables } from '../../lib/database.types';

export type GlucoseUnit = Enums<'glucose_unit'>;
/** The dashboard periods that can be saved; a custom date range cannot. */
export type DashboardPeriod = Enums<'dashboard_period'>;
export type UserSettings = Tables<'user_settings'>;

const SETTINGS_KEY = ['settings'] as const;
const SAVE_PERIOD_KEY = ['save-dashboard-period'] as const;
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

/**
 * Updates the loaded settings after a save, only if they are the saving account's: a save can
 * finish after logging out, when the cache is empty or holds the next account's settings.
 */
function patchSettings(queryClient: QueryClient, userId: string, saved: Partial<UserSettings>) {
  queryClient.setQueryData<UserSettings>(SETTINGS_KEY, (settings) =>
    settings?.user_id === userId ? { ...settings, ...saved } : settings,
  );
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
    onSuccess: ({ user_id, glucose_unit }) => {
      patchSettings(queryClient, user_id, { glucose_unit });
    },
  });
}

/** Saves the dashboard period on the account, for the next time the app is opened on any device. */
export function useUpdateDashboardPeriod() {
  const queryClient = useQueryClient();
  return useMutation({
    // Same scope = one at a time, so quick changes are saved in the order they were made.
    scope: { id: 'dashboard-period' },
    mutationKey: SAVE_PERIOD_KEY,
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
      patchSettings(queryClient, user_id, { dashboard_period });
    },
  });
}

/**
 * Resolves once no dashboard period is being saved or queued, or after `timeoutMs`. Logging out
 * waits for this, because it ends the session and drops the queue.
 */
export function periodSavesSettled(queryClient: QueryClient, timeoutMs = 2000): Promise<void> {
  const saving = () => queryClient.isMutating({ mutationKey: SAVE_PERIOD_KEY }) > 0;
  if (!saving()) return Promise.resolve();
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      unsubscribe();
      resolve();
    };
    const timer = setTimeout(finish, timeoutMs);
    const unsubscribe = queryClient.getMutationCache().subscribe(() => {
      if (!saving()) finish();
    });
  });
}
