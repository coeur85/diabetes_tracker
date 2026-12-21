import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/useToast';
import { currentTimeZone, zonedDateParts } from '../../lib/datetime';
import { safeReturnPath } from '../../lib/navigation';
import { useCreateMeal } from './hooks';
import { MealForm } from './MealForm';
import { guessMealCategory, toMealInput, type MealFormValues } from './schema';

export default function MealNewPage() {
  const create = useCreateMeal();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [timeZone] = useState(currentTimeZone);
  const [initialValues] = useState<MealFormValues>(() => {
    const now = zonedDateParts(new Date().toISOString(), timeZone);
    return {
      category: guessMealCategory(now.time),
      description: '',
      carbs: '',
      protein: '',
      fat: '',
      kcal: '',
      nutritionSource: null,
      ...now,
    };
  });
  const from = safeReturnPath(params.get('from'), '/meals');

  async function save(values: MealFormValues) {
    await create.mutateAsync(toMealInput(values, timeZone));
    toast.show('Meal saved');
    void navigate(from);
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Add meal" backTo={from} />
      <MealForm initialValues={initialValues} timeZone={timeZone} onSubmit={save} />
    </div>
  );
}
