import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '../../components/ui/Button';
import { OfflineHint } from '../../components/ui/OfflineHint';
import { useOnlineStatus } from '../../lib/useOnlineStatus';
import { DateTimeFields } from '../../components/ui/DateTimeFields';
import { Field } from '../../components/ui/Field';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { toUserMessage } from '../../lib/errors';
import { glucoseSchema, GLUCOSE_UNITS, type GlucoseFormValues, type GlucoseUnit } from './schema';

interface GlucoseFormProps {
  initialValues: GlucoseFormValues;
  /** Zone the date and time are entered in: the device zone for new readings, the record's zone when editing. */
  timeZone: string;
  /** Note under the date and time, e.g. when editing a reading from another zone. */
  timeHint?: string;
  onSubmit: (values: GlucoseFormValues) => Promise<void>;
}

const UNIT_OPTIONS = GLUCOSE_UNITS.map((u) => ({ value: u, label: u }));

export function GlucoseForm({ initialValues, timeZone, timeHint, onSubmit }: GlucoseFormProps) {
  const schema = useMemo(() => glucoseSchema(timeZone), [timeZone]);
  const {
    register,
    handleSubmit,
    setValue,
    trigger,
    control,
    formState: { errors, isSubmitting },
  } = useForm<GlucoseFormValues>({ resolver: zodResolver(schema), defaultValues: initialValues });
  const online = useOnlineStatus();
  const [serverError, setServerError] = useState<string | null>(null);
  const unit = useWatch({ control, name: 'unit' });

  // Changing the unit never converts the number; it only changes which limits apply.
  function changeUnit(next: GlucoseUnit) {
    setValue('unit', next);
    if (errors.value) void trigger('value');
  }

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
        <span className="text-[17px] font-medium">Unit</span>
        <SegmentedControl
          label="Unit"
          options={UNIT_OPTIONS}
          value={unit}
          onChange={changeUnit}
          disabled={isSubmitting}
        />
      </div>
      <Field
        label={`Glucose in ${unit}`}
        inputMode="decimal"
        autoComplete="off"
        error={errors.value?.message}
        {...register('value')}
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
      <Button type="submit" tone="glucose" loading={isSubmitting} disabled={!online}>
        {isSubmitting ? 'Saving…' : 'Save reading'}
      </Button>
      <OfflineHint />
    </form>
  );
}
