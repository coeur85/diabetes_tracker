import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '../../components/ui/Button';
import { OfflineHint } from '../../components/ui/OfflineHint';
import { useOnlineStatus } from '../../lib/useOnlineStatus';
import { DateTimeFields } from '../../components/ui/DateTimeFields';
import { TextArea } from '../../components/ui/TextArea';
import { toUserMessage } from '../../lib/errors';
import { MEAL_DESCRIPTION_COUNTER_FROM, MEAL_DESCRIPTION_MAX } from '../../lib/limits';
import { CategoryPicker } from './CategoryPicker';
import { mealSchema, type MealFormValues } from './schema';

interface MealFormProps {
  initialValues: MealFormValues;
  /** Zone the date and time are entered in: the device zone for new meals, the record's zone when editing. */
  timeZone: string;
  timeHint?: string;
  onSubmit: (values: MealFormValues) => Promise<void>;
}

export function MealForm({ initialValues, timeZone, timeHint, onSubmit }: MealFormProps) {
  const schema = useMemo(() => mealSchema(timeZone), [timeZone]);
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<MealFormValues>({ resolver: zodResolver(schema), defaultValues: initialValues });
  const online = useOnlineStatus();
  const [serverError, setServerError] = useState<string | null>(null);
  const category = useWatch({ control, name: 'category' });
  const description = useWatch({ control, name: 'description' });
  const length = description.trim().length;

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await onSubmit(values);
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
      <Button type="submit" tone="meal" loading={isSubmitting} disabled={!online}>
        {isSubmitting ? 'Saving…' : 'Save meal'}
      </Button>
      <OfflineHint />
    </form>
  );
}
