import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '../../components/ui/Button';
import { OfflineHint } from '../../components/ui/OfflineHint';
import { useOnlineStatus } from '../../lib/useOnlineStatus';
import { DateTimeFields } from '../../components/ui/DateTimeFields';
import { Field } from '../../components/ui/Field';
import { TextArea } from '../../components/ui/TextArea';
import { useToast } from '../../components/ui/useToast';
import { toUserMessage } from '../../lib/errors';
import { MEAL_DESCRIPTION_COUNTER_FROM, MEAL_DESCRIPTION_MAX } from '../../lib/limits';
import { CategoryPicker } from './CategoryPicker';
import { useEstimateNutrition } from './estimate';
import { mealSchema, nutritionText, type MealFormValues } from './schema';

const NUTRITION_FIELDS = ['carbs', 'protein', 'fat', 'kcal'] as const;
type NutritionField = (typeof NUTRITION_FIELDS)[number];
const ESTIMATE_FAILED = "Couldn't estimate nutrition. Try again.";

interface MealFormProps {
  initialValues: MealFormValues;
  /** Zone the date and time are entered in: the device zone for new meals, the record's zone when editing. */
  timeZone: string;
  timeHint?: string;
  /** Also gets the values the form started with (later refetches of the record don't change them). */
  onSubmit: (values: MealFormValues, loaded: MealFormValues) => Promise<void>;
}

export function MealForm({ initialValues, timeZone, timeHint, onSubmit }: MealFormProps) {
  const schema = useMemo(() => mealSchema(timeZone), [timeZone]);
  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    clearErrors,
    control,
    formState: { errors, isSubmitting },
  } = useForm<MealFormValues>({ resolver: zodResolver(schema), defaultValues: initialValues });
  const online = useOnlineStatus();
  const toast = useToast();
  const estimate = useEstimateNutrition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [loaded] = useState(initialValues);
  // The trimmed description the current estimate was made for (null when there is none).
  const [estimatedFor, setEstimatedFor] = useState<string | null>(
    initialValues.nutritionSource === 'estimated' ? initialValues.description.trim() : null,
  );
  const category = useWatch({ control, name: 'category' });
  const description = useWatch({ control, name: 'description' });
  const nutritionSource = useWatch({ control, name: 'nutritionSource' });
  const trimmed = description.trim();
  const length = trimmed.length;
  const hasEstimate = estimatedFor !== null || nutritionSource === 'estimated';
  const outdated =
    nutritionSource === 'estimated' && estimatedFor !== null && estimatedFor !== trimmed;

  async function runEstimate() {
    try {
      const totals = await estimate.mutateAsync(trimmed);
      setValue('carbs', nutritionText(totals.carbs_g), { shouldDirty: true });
      setValue('protein', nutritionText(totals.protein_g), { shouldDirty: true });
      setValue('fat', nutritionText(totals.fat_g), { shouldDirty: true });
      setValue('kcal', nutritionText(totals.kcal), { shouldDirty: true });
      setValue('nutritionSource', 'estimated', { shouldDirty: true });
      clearErrors([...NUTRITION_FIELDS]);
      setEstimatedFor(trimmed);
    } catch {
      toast.show(ESTIMATE_FAILED);
    }
  }

  /** A hand edit of one of the four values: the numbers are the user's now (or unset, if all are blank). */
  function nutritionChanged(field: NutritionField, text: string) {
    const allBlank = NUTRITION_FIELDS.every(
      (name) => (name === field ? text : getValues(name)).trim() === '',
    );
    setValue('nutritionSource', allBlank ? null : 'manual', { shouldDirty: true });
  }
  // Read-only (not disabled, so the values still submit) while an estimate is running, so the
  // result can't overwrite a hand edit made in the meantime.
  const nutritionRegister = (field: NutritionField) =>
    register(field, {
      onChange: (event: { target: { value: string } }) =>
        nutritionChanged(field, event.target.value),
    });

  const submit = handleSubmit(async (values) => {
    // Saving now would drop the pending estimate's result (Enter can submit past the disabled button).
    if (estimate.isPending) return;
    setServerError(null);
    try {
      await onSubmit(values, loaded);
    } catch (error) {
      setServerError(toUserMessage(error));
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <span className="text-[17px] font-medium">Category</span>
        <CategoryPicker
          value={category}
          onChange={(next) => setValue('category', next)}
          disabled={isSubmitting}
        />
        {errors.category ? (
          <p className="text-[15px] text-error">{errors.category.message}</p>
        ) : null}
      </div>
      <TextArea
        label="What did you eat?"
        hint="One item per line"
        error={errors.description?.message}
        note={
          length >= MEAL_DESCRIPTION_COUNTER_FROM
            ? `${length} / ${MEAL_DESCRIPTION_MAX}`
            : undefined
        }
        {...register('description')}
      />
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1.5 text-[17px] font-medium">Nutrition (optional)</legend>
        <Button
          variant="secondary"
          loading={estimate.isPending}
          disabled={!online || isSubmitting || length === 0 || length > MEAL_DESCRIPTION_MAX}
          onClick={() => void runEstimate()}
        >
          {estimate.isPending
            ? 'Estimating…'
            : hasEstimate
              ? 'Estimate again'
              : 'Estimate nutrition'}
        </Button>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Carbs (g)"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            readOnly={estimate.isPending}
            error={errors.carbs?.message}
            {...nutritionRegister('carbs')}
          />
          <Field
            label="Protein (g)"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            readOnly={estimate.isPending}
            error={errors.protein?.message}
            {...nutritionRegister('protein')}
          />
          <Field
            label="Fat (g)"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            readOnly={estimate.isPending}
            error={errors.fat?.message}
            {...nutritionRegister('fat')}
          />
          <Field
            label="Calories (kcal)"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            readOnly={estimate.isPending}
            error={errors.kcal?.message}
            {...nutritionRegister('kcal')}
          />
        </div>
        {outdated ? (
          <p className="text-[15px] text-ink-muted">
            The description changed since the estimate. The numbers may be out of date.
          </p>
        ) : null}
        <p className="text-[15px] text-ink-muted">
          Estimating sends the description to an AI service (OpenRouter). Estimate only. Check
          before using it for insulin doses.
        </p>
      </fieldset>
      <DateTimeFields
        dateProps={register('date')}
        timeProps={register('time')}
        dateError={errors.date?.message}
        timeError={errors.time?.message}
        hint={timeHint}
      />
      {serverError ? (
        <p role="alert" className="text-error">
          {serverError}
        </p>
      ) : null}
      <Button
        type="submit"
        tone="meal"
        loading={isSubmitting}
        disabled={!online || estimate.isPending}
      >
        {isSubmitting ? 'Saving…' : 'Save meal'}
      </Button>
      <OfflineHint />
    </form>
  );
}
