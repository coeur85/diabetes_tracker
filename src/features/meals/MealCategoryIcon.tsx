import { MEAL_CATEGORY_ICONS } from './mealCategoryIcons';
import type { MealCategory } from './schema';

/** Decorative icon for a meal category; the label text always sits next to it. */
export function MealCategoryIcon({
  category,
  className = 'size-5',
}: {
  category: MealCategory;
  className?: string;
}) {
  const Icon = MEAL_CATEGORY_ICONS[category];
  return <Icon className={className} />;
}
