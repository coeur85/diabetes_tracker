import type { QueryClient } from '@tanstack/react-query';

/** Key prefixes the dashboard (Phase 5) will use. Every record mutation invalidates them. */
export const latestKey = ['latest'] as const;
/** The dashboard's chart and log: the records in the selected period. */
export const activityKey = ['activity'] as const;

export function invalidateDashboard(queryClient: QueryClient): Promise<unknown> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: latestKey }),
    queryClient.invalidateQueries({ queryKey: activityKey }),
  ]);
}
