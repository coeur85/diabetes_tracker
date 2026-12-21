import { RecordListView } from '../../components/ui/RecordListView';
import { RecordRow } from '../../components/ui/RecordRow';
import { formatTimeInZone } from '../../lib/datetime';
import type { Meal } from './api';
import { useMealList } from './hooks';
import { MealSummary } from './MealSummary';
import { MEAL_CATEGORY_LABELS, mealItemsText, nutritionLabel } from './schema';

function mealLabel(r: Meal, time: string): string {
  const nutrition = nutritionLabel(r);
  return `${MEAL_CATEGORY_LABELS[r.category]}: ${mealItemsText(r.description)}${nutrition ? `, ${nutrition}` : ''} at ${time}`;
}

export default function MealListPage() {
  const query = useMealList();
  return (
    <RecordListView
      title="Meals"
      tone="meal"
      newPath="/meals/new"
      addLabel="Add meal"
      emptyTitle="No meals yet."
      emptyDescription="Add your first meal."
      query={query}
      getKey={(r) => r.id}
      getOccurredAt={(r) => r.occurred_at}
      getTimeZone={(r) => r.time_zone}
      renderRow={(r) => (
        <RecordRow
          to={`/meals/${r.id}`}
          tone="meal"
          time={formatTimeInZone(r.occurred_at, r.time_zone)}
          label={mealLabel(r, formatTimeInZone(r.occurred_at, r.time_zone))}
        >
          <MealSummary
            category={r.category}
            description={r.description}
            itemsClassName="text-ink-muted"
            nutrition={r}
          />
        </RecordRow>
      )}
    />
  );
}
