import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { Button } from '../../components/ui/Button';
import { OfflineHint } from '../../components/ui/OfflineHint';
import { useOnlineStatus } from '../../lib/useOnlineStatus';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LinkButton } from '../../components/ui/LinkButton';
import { ListSkeleton } from '../../components/ui/ListSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/useToast';
import { currentTimeZone, zonedDateParts } from '../../lib/datetime';
import { toUserMessage } from '../../lib/errors';
import { safeReturnPath } from '../../lib/navigation';
import { useDeleteMeal, useMeal, useUpdateMeal } from './hooks';
import { MealForm } from './MealForm';
import { keepUntouchedNutrition, nutritionText, toMealInput, type MealFormValues } from './schema';

export default function MealEditPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const from = safeReturnPath(params.get('from'), '/meals');
  const meal = useMeal(id);
  const update = useUpdateMeal(id);
  const remove = useDeleteMeal(id);
  const online = useOnlineStatus();
  const toast = useToast();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  let content;
  if (meal.isPending) {
    content = <ListSkeleton rows={4} />;
  } else if (meal.isError) {
    content = <ErrorState onRetry={() => void meal.refetch()} />;
  } else if (!meal.data) {
    content = (
      <EmptyState
        title="Meal not found."
        description="It may have been deleted."
        action={
          <LinkButton to="/meals" tone="meal">
            Back to meals
          </LinkButton>
        }
      />
    );
  } else {
    const record = meal.data;
    // Show and keep the record's own zone, not the device's.
    const timeZone = record.time_zone;
    // Nutrition is compared with what the form loaded, not the latest fetch of the record, so a
    // background refetch can't make an untouched field look edited (or an edit look untouched).
    const save = async (values: MealFormValues, loaded: MealFormValues) => {
      await update.mutateAsync(
        keepUntouchedNutrition(toMealInput(values, timeZone), toMealInput(loaded, timeZone)),
      );
      toast.show('Meal updated');
      void navigate(from);
    };
    const confirmDelete = async () => {
      setDeleteError(null);
      try {
        await remove.mutateAsync();
        toast.show('Meal deleted');
        void navigate(from);
      } catch (error) {
        setConfirming(false);
        setDeleteError(toUserMessage(error));
      }
    };
    content = (
      <>
        <MealForm
          key={record.id}
          initialValues={{
            category: record.category,
            description: record.description,
            carbs: nutritionText(record.carbs_g),
            protein: nutritionText(record.protein_g),
            fat: nutritionText(record.fat_g),
            kcal: nutritionText(record.kcal),
            nutritionSource: record.nutrition_source,
            ...zonedDateParts(record.occurred_at, timeZone),
          }}
          timeZone={timeZone}
          timeHint={
            timeZone === currentTimeZone()
              ? undefined
              : `Time shown in ${timeZone}, where it was recorded.`
          }
          onSubmit={save}
        />
        <hr className="border-hairline" />
        {deleteError ? (
          <p role="alert" className="text-error">
            {deleteError}
          </p>
        ) : null}
        <Button variant="danger" disabled={!online} onClick={() => setConfirming(true)}>
          Delete meal
        </Button>
        <OfflineHint />
        <ConfirmDialog
          open={confirming}
          title="Delete this meal?"
          message="This can't be undone."
          confirmLabel="Delete"
          destructive
          busy={remove.isPending}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setConfirming(false)}
        />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Edit meal" backTo={from} />
      {content}
    </div>
  );
}
