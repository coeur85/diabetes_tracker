import { MealCategoryIcon } from './MealCategoryIcon';
import { MEAL_CATEGORY_LABELS, mealItems, type MealCategory } from './schema';

/** Category label with its icon on the first line, then one food item per line. */
export function MealSummary({
  category,
  description,
  itemsClassName = '',
}: {
  category: MealCategory;
  description: string;
  itemsClassName?: string;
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
    </span>
  );
}
