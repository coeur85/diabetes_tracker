import { MealCategoryIcon } from './MealCategoryIcon';
import { MealNutrition, type MealNutritionValues } from './MealNutrition';
import { MEAL_CATEGORY_LABELS, mealItems, type MealCategory } from './schema';

/** Category label with its icon on the first line, then one food item per line, then any nutrition. */
export function MealSummary({
  category,
  description,
  itemsClassName = '',
  nutrition,
}: {
  category: MealCategory;
  description: string;
  itemsClassName?: string;
  nutrition?: MealNutritionValues;
}) {
  return (
    <span className="block min-w-0">
      <span className="flex min-h-8 items-center gap-2 text-[17px] font-bold">
        <MealCategoryIcon category={category} className="size-5 shrink-0 text-meal" />
        {MEAL_CATEGORY_LABELS[category]}
      </span>
      {mealItems(description).map((item, index) => (
        <span
          key={index}
          className={`block min-w-0 text-[17px] leading-6 break-words ${itemsClassName}`}
        >
          {item}
        </span>
      ))}
      {nutrition ? (
        <span className="mt-1 block">
          <MealNutrition meal={nutrition} />
        </span>
      ) : null}
    </span>
  );
}
