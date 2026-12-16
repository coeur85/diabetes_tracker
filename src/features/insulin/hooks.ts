import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Cursor } from '../../lib/keyset';
import { invalidateDashboard } from '../../lib/queryKeys';
import { createInsulin, getInsulin, listInsulin, removeInsulin, updateInsulin } from './api';
import type { InsulinInput } from './schema';

export const insulinKeys = {
  all: ['insulin'] as const,
  list: () => [...insulinKeys.all, 'list'] as const,
  detail: (id: string) => [...insulinKeys.all, 'detail', id] as const,
};

export function useInsulinList() {
  return useInfiniteQuery({
    queryKey: insulinKeys.list(),
    initialPageParam: null as Cursor | null,
    queryFn: ({ pageParam }) => listInsulin(pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

export function useInsulinInjection(id: string) {
  return useQuery({ queryKey: insulinKeys.detail(id), queryFn: () => getInsulin(id) });
}

export function useCreateInsulin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: InsulinInput) => createInsulin(input),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: insulinKeys.all }),
        invalidateDashboard(queryClient),
      ]),
  });
}

export function useUpdateInsulin(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: InsulinInput) => updateInsulin(id, input),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: insulinKeys.all }),
        invalidateDashboard(queryClient),
      ]),
  });
}

export function useDeleteInsulin(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => removeInsulin(id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: insulinKeys.detail(id) });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: insulinKeys.all }),
        invalidateDashboard(queryClient),
      ]);
    },
  });
}
