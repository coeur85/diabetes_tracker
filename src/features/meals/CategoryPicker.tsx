import { MealCategoryIcon } from './MealCategoryIcon';
import { MEAL_CATEGORIES, MEAL_CATEGORY_LABELS, type MealCategory } from './schema';

interface CategoryPickerProps {
  value: MealCategory;
  onChange: (value: MealCategory) => void;
  disabled?: boolean;
}

/** Five large options in a grid (radio group). */
export function CategoryPicker({ value, onChange, disabled = false }: CategoryPickerProps) {
  return (
    <div role="radiogroup" aria-label="Category" className="grid grid-cols-2 gap-2">
      {MEAL_CATEGORIES.map((category, index) => {
        const selected = category === value;
        return (
          <button
            key={category}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(category)}
            className={`flex h-14 items-center justify-center gap-2 rounded-xl border-2 text-[17px] font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-60 ${
              index === MEAL_CATEGORIES.length - 1 ? 'col-span-2' : ''
            } ${
              selected
                ? 'border-transparent bg-meal text-paper'
                : 'border-ink-muted bg-transparent text-ink'
            }`}
          >
            {/* Unselected: meal-coloured icon; selected: follows the paper-coloured text on the meal fill. */}
            <MealCategoryIcon
              category={category}
              className={`size-6 shrink-0 ${selected ? '' : 'text-meal'}`}
            />
            {MEAL_CATEGORY_LABELS[category]}
          </button>
        );
      })}
    </div>
  );
}
