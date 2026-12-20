import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Cursor } from '../../lib/keyset';
import { invalidateDashboard } from '../../lib/queryKeys';
import { createMeal, getMeal, listMeals, removeMeal, updateMeal } from './api';
import type { MealInput, MealUpdate } from './schema';

export const mealKeys = {
  all: ['meals'] as const,
  list: () => [...mealKeys.all, 'list'] as const,
  detail: (id: string) => [...mealKeys.all, 'detail', id] as const,
};

export function useMealList() {
  return useInfiniteQuery({
    queryKey: mealKeys.list(),
    initialPageParam: null as Cursor | null,
    queryFn: ({ pageParam }) => listMeals(pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

export function useMeal(id: string) {
  return useQuery({ queryKey: mealKeys.detail(id), queryFn: () => getMeal(id) });
}

export function useCreateMeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: MealInput) => createMeal(input),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: mealKeys.all }),
        invalidateDashboard(queryClient),
      ]),
  });
}

export function useUpdateMeal(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: MealUpdate) => updateMeal(id, input),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: mealKeys.all }),
        invalidateDashboard(queryClient),
      ]),
  });
}

export function useDeleteMeal(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => removeMeal(id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: mealKeys.detail(id) });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: mealKeys.all }),
        invalidateDashboard(queryClient),
      ]);
    },
  });
}
