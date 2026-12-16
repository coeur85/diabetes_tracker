import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Cursor } from '../../lib/keyset';
import { invalidateDashboard } from '../../lib/queryKeys';
import { createGlucose, getGlucose, listGlucose, removeGlucose, updateGlucose } from './api';
import type { GlucoseInput } from './schema';

export const glucoseKeys = {
  all: ['glucose'] as const,
  list: () => [...glucoseKeys.all, 'list'] as const,
  detail: (id: string) => [...glucoseKeys.all, 'detail', id] as const,
};

export function useGlucoseList() {
  return useInfiniteQuery({
    queryKey: glucoseKeys.list(),
    initialPageParam: null as Cursor | null,
    queryFn: ({ pageParam }) => listGlucose(pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

export function useGlucoseReading(id: string) {
  return useQuery({ queryKey: glucoseKeys.detail(id), queryFn: () => getGlucose(id) });
}

export function useCreateGlucose() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: GlucoseInput) => createGlucose(input),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: glucoseKeys.all }),
        invalidateDashboard(queryClient),
      ]),
  });
}

export function useUpdateGlucose(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: GlucoseInput) => updateGlucose(id, input),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: glucoseKeys.all }),
        invalidateDashboard(queryClient),
      ]),
  });
}

export function useDeleteGlucose(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => removeGlucose(id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: glucoseKeys.detail(id) });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: glucoseKeys.all }),
        invalidateDashboard(queryClient),
      ]);
    },
  });
}
