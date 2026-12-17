import type { QueryClient } from '@tanstack/react-query';

/** Key prefixes the dashboard (Phase 5) will use. Every record mutation invalidates them. */
export const todayKey = ['today'] as const;
export const latestKey = ['latest'] as const;
/** The dashboard's glucose chart (last 36 hours). */
export const chartKey = ['chart'] as const;

export function invalidateDashboard(queryClient: QueryClient): Promise<unknown> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: todayKey }),
    queryClient.invalidateQueries({ queryKey: latestKey }),
    queryClient.invalidateQueries({ queryKey: chartKey }),
  ]);
}
