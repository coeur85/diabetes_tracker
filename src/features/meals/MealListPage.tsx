import { RecordListView } from '../../components/ui/RecordListView';
import { RecordRow } from '../../components/ui/RecordRow';
import { formatTimeInZone } from '../../lib/datetime';
import { useMealList } from './hooks';
import { MealSummary } from './MealSummary';
import { MEAL_CATEGORY_LABELS, mealItemsText } from './schema';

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
          label={`${MEAL_CATEGORY_LABELS[r.category]}: ${mealItemsText(r.description)} at ${formatTimeInZone(r.occurred_at, r.time_zone)}`}
        >
          <MealSummary
            category={r.category}
            description={r.description}
            itemsClassName="text-ink-muted"
          />
        </RecordRow>
      )}
    />
  );
}
