import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '../../components/ui/Button';
import { OfflineHint } from '../../components/ui/OfflineHint';
import { useOnlineStatus } from '../../lib/useOnlineStatus';
import { DateTimeFields } from '../../components/ui/DateTimeFields';
import { Field } from '../../components/ui/Field';
import { toUserMessage } from '../../lib/errors';
import { insulinSchema, type InsulinFormValues } from './schema';

interface InsulinFormProps {
  initialValues: InsulinFormValues;
  /** Zone the date and time are entered in: the device zone for new injections, the record's zone when editing. */
  timeZone: string;
  timeHint?: string;
  onSubmit: (values: InsulinFormValues) => Promise<void>;
}

export function InsulinForm({ initialValues, timeZone, timeHint, onSubmit }: InsulinFormProps) {
  const schema = useMemo(() => insulinSchema(timeZone), [timeZone]);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<InsulinFormValues>({ resolver: zodResolver(schema), defaultValues: initialValues });
  const online = useOnlineStatus();
  const [serverError, setServerError] = useState<string | null>(null);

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
      <Field
        label="Units"
        inputMode="numeric"
        autoComplete="off"
        error={errors.units?.message}
        {...register('units')}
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
      <Button type="submit" tone="insulin" loading={isSubmitting} disabled={!online}>
        {isSubmitting ? 'Saving…' : 'Save injection'}
      </Button>
      <OfflineHint />
    </form>
  );
}
