import type { ComponentType } from 'react';
import {
  BreakfastIcon,
  DinnerIcon,
  FourthMealIcon,
  LunchIcon,
  SnackIcon,
} from '../../components/ui/Icons';
import type { MealCategory } from './schema';

export const MEAL_CATEGORY_ICONS: Record<MealCategory, ComponentType<{ className?: string }>> = {
  breakfast: BreakfastIcon,
  lunch: LunchIcon,
  dinner: DinnerIcon,
  snack: SnackIcon,
  fourth_meal: FourthMealIcon,
};
