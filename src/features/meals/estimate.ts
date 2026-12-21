import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { getSupabase } from '../../lib/supabase';

const totalsSchema = z.object({
  carbs_g: z.number(),
  protein_g: z.number(),
  fat_g: z.number(),
  kcal: z.number(),
});
const responseSchema = z.object({ totals: totalsSchema });

export type NutritionTotals = z.infer<typeof totalsSchema>;

/** Asks the estimate-meal Edge Function for the nutrition totals of a meal description. */
export async function estimateNutrition(description: string): Promise<NutritionTotals> {
  const { data, error } = await getSupabase().functions.invoke('estimate-meal', {
    body: { description },
  });
  if (error) throw error;
  const parsed = responseSchema.safeParse(data);
  if (!parsed.success) throw new Error('Unexpected estimate response');
  return parsed.data.totals;
}

export function useEstimateNutrition() {
  return useMutation({ mutationFn: (description: string) => estimateNutrition(description) });
}
