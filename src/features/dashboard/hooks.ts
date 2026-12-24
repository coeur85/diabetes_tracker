import { useQuery, type QueryKey } from '@tanstack/react-query';
import { activityKey, latestKey } from '../../lib/queryKeys';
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
import { inWindow } from './chart';
import type { ResolvedPeriod } from './period';

export type ActivityItem =
  | ({ kind: 'glucose' } & GlucoseReading)
  | ({ kind: 'insulin' } & InsulinInjection)
  | ({ kind: 'meal' } & Meal);

/** Merges the rows of each type into one list, oldest first (ties broken by id for a stable order). */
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

/**
 * The query key for one record type in a period. The fetch range moves once an hour for rolling
 * options (see rollingFetchRange); the option id keeps one option's rows from standing in for another's.
 */
function periodKey(period: ResolvedPeriod, type: 'glucose' | 'insulin' | 'meals') {
  return [...activityKey, type, period.id, period.fetch.start, period.fetch.end] as const;
}

/**
 * Keeps the previous hour's rows on screen while the next hour's load, but only within the same
 * rolling option: switching options shows a skeleton rather than another window's rows.
 */
function keepWithinOption<T>(period: ResolvedPeriod) {
  return (previous: T | undefined, previousQuery: { queryKey: QueryKey } | undefined) =>
    period.rolling && previousQuery?.queryKey[2] === period.id ? previous : undefined;
}

/** Glucose in the period. The chart and the log both call this with the same key, so it is fetched once. */
export function usePeriodGlucose(period: ResolvedPeriod) {
  return useQuery({
    queryKey: periodKey(period, 'glucose'),
    queryFn: () => fetchGlucoseInRange(period.fetch),
    placeholderData: keepWithinOption<GlucoseReading[]>(period),
  });
}

export function useLatestInjection() {
  return useQuery({ queryKey: [...latestKey, 'insulin'], queryFn: fetchLatestInsulin });
}

/** Glucose, insulin and meals in the period, newest first, in three parallel queries (glucose shared with the chart). */
export function usePeriodActivity(period: ResolvedPeriod) {
  const glucose = usePeriodGlucose(period);
  // Separate useQuery calls rather than useQueries: a useQueries observer is replaced when its key
  // changes, so the hourly move would lose the previous rows that placeholderData keeps on screen.
  const insulin = useQuery({
    queryKey: periodKey(period, 'insulin'),
    queryFn: () => fetchInsulinInRange(period.fetch),
    placeholderData: keepWithinOption<InsulinInjection[]>(period),
  });
  const meals = useQuery({
    queryKey: periodKey(period, 'meals'),
    queryFn: () => fetchMealsInRange(period.fetch),
    placeholderData: keepWithinOption<Meal[]>(period),
  });

  const isPending = glucose.isPending || insulin.isPending || meals.isPending;
  const isError = glucose.isError || insulin.isError || meals.isError;
  // Trim the hour-snapped start only: the fetch already ends past now, so entries a few minutes
  // ahead (allowed by the DB) stay in the log instead of vanishing until their time comes.
  const range = { start: period.window.start, end: period.fetch.end };
  const items =
    glucose.data && insulin.data && meals.data
      ? mergeActivity(
          inWindow(glucose.data, range),
          inWindow(insulin.data, range),
          inWindow(meals.data, range),
        ).reverse() // mergeActivity returns a new array, oldest first (the report relies on that).
      : undefined;

  const refetch = () =>
    Promise.all([glucose, insulin, meals].filter((q) => q.isError).map((q) => q.refetch()));

  return { items, isPending, isError, refetch };
}
