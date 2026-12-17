import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import { currentTimeZone, localDayRange, zonedDateParts } from '../../lib/datetime';
import { chartKey, latestKey, todayKey } from '../../lib/queryKeys';
import type { GlucoseReading } from '../glucose/api';
import type { InsulinInjection } from '../insulin/api';
import type { Meal } from '../meals/api';
import {
  fetchGlucoseInRange,
  fetchInsulinInRange,
  fetchLatestGlucose,
  fetchLatestInsulin,
  fetchMealsInRange,
} from './api';
import { chartFetchRange } from './chart';

export type ActivityItem =
  | ({ kind: 'glucose' } & GlucoseReading)
  | ({ kind: 'insulin' } & InsulinInjection)
  | ({ kind: 'meal' } & Meal);

/** Merges today's rows of each type into one list, oldest first, so the day reads top to bottom (ties broken by id for a stable order). */
export function mergeActivity(
  glucose: readonly GlucoseReading[],
  insulin: readonly InsulinInjection[],
  meals: readonly Meal[],
): ActivityItem[] {
  const items: ActivityItem[] = [
    ...glucose.map((row) => ({ kind: 'glucose' as const, ...row })),
    ...insulin.map((row) => ({ kind: 'insulin' as const, ...row })),
    ...meals.map((row) => ({ kind: 'meal' as const, ...row })),
  ];
  return items.sort((a, b) => {
    const diff = new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime();
    if (diff !== 0) return diff;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/** e.g. "2 meals · 3 readings · 1 injection". Types with no entries are left out. */
export function activityCounts(items: readonly ActivityItem[]): string {
  const count = (kind: ActivityItem['kind']) => items.filter((i) => i.kind === kind).length;
  const parts = [
    [count('meal'), 'meal', 'meals'],
    [count('glucose'), 'reading', 'readings'],
    [count('insulin'), 'injection', 'injections'],
  ] as const;
  return parts
    .filter(([n]) => n > 0)
    .map(([n, one, many]) => `${n} ${n === 1 ? one : many}`)
    .join(' · ');
}

export function useLatestGlucose() {
  return useQuery({ queryKey: [...latestKey, 'glucose'], queryFn: fetchLatestGlucose });
}

/** Glucose for the chart's last-36-hours window. The fetch range moves once an hour; see chartFetchRange. */
export function useChartGlucose(now: Date) {
  const range = chartFetchRange(now);
  return useQuery({
    queryKey: [...chartKey, 'glucose', range.start],
    queryFn: () => fetchGlucoseInRange(range),
    // Keep showing the previous hour's rows while the next hour's load, instead of a skeleton.
    placeholderData: keepPreviousData,
  });
}

export function useLatestInjection() {
  return useQuery({ queryKey: [...latestKey, 'insulin'], queryFn: fetchLatestInsulin });
}

/**
 * Today's glucose, insulin and meals in three parallel queries. `now` decides which day "today" is;
 * the local date is part of the key, so the data is refetched when midnight passes.
 */
export function useTodayActivity(now: Date) {
  const timeZone = currentTimeZone();
  const day = zonedDateParts(now.toISOString(), timeZone).date;
  const range = localDayRange(now, timeZone);
  const key = [...todayKey, day, timeZone] as const;

  const [glucose, insulin, meals] = useQueries({
    queries: [
      { queryKey: [...key, 'glucose'], queryFn: () => fetchGlucoseInRange(range) },
      { queryKey: [...key, 'insulin'], queryFn: () => fetchInsulinInRange(range) },
      { queryKey: [...key, 'meals'], queryFn: () => fetchMealsInRange(range) },
    ],
  });

  const isPending = glucose.isPending || insulin.isPending || meals.isPending;
  const isError = glucose.isError || insulin.isError || meals.isError;
  const items =
    glucose.data && insulin.data && meals.data
      ? mergeActivity(glucose.data, insulin.data, meals.data)
      : undefined;

  const refetch = () =>
    Promise.all([glucose, insulin, meals].filter((q) => q.isError).map((q) => q.refetch()));

  return { items, isPending, isError, refetch };
}
