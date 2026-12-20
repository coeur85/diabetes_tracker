import type { ReactNode } from 'react';
import { CaloriesIcon, CarbsIcon, FatIcon, ProteinIcon } from '../../components/ui/Icons';
import { hasNutrition, type NutritionSource } from './schema';

export interface MealNutritionValues {
  carbs_g: number | null;
  protein_g: number | null;
  fat_g: number | null;
  kcal: number | null;
  nutrition_source: NutritionSource | null;
}

function Chip({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <span className="tabular inline-flex items-center gap-1 text-[15px] text-ink-muted">
      {icon}
      {text}
    </span>
  );
}

/** A wrapping row of chips for the nutrition values that are set; nothing when none is. */
export function MealNutrition({ meal }: { meal: MealNutritionValues }) {
  if (!hasNutrition(meal)) return null;
  const approx = meal.nutrition_source === 'estimated' ? '≈' : '';
  const icon = 'size-4 shrink-0 text-meal';
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {approx ? <span className="sr-only">Estimated</span> : null}
      {meal.carbs_g !== null ? (
        <Chip icon={<CarbsIcon className={icon} />} text={`${approx}${meal.carbs_g} g`} />
      ) : null}
      {meal.protein_g !== null ? (
        <Chip icon={<ProteinIcon className={icon} />} text={`${approx}${meal.protein_g} g`} />
      ) : null}
      {meal.fat_g !== null ? (
        <Chip icon={<FatIcon className={icon} />} text={`${approx}${meal.fat_g} g`} />
      ) : null}
      {meal.kcal !== null ? (
        <Chip icon={<CaloriesIcon className={icon} />} text={`${approx}${meal.kcal} kcal`} />
      ) : null}
    </span>
  );
}
