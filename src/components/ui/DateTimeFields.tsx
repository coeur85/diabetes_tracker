import type { UseFormRegisterReturn } from 'react-hook-form';
import { Field } from './Field';

interface DateTimeFieldsProps {
  dateProps: UseFormRegisterReturn;
  timeProps: UseFormRegisterReturn;
  dateError?: string;
  timeError?: string;
  /** Optional note under the fields, e.g. which time zone the record was made in. */
  hint?: string;
}

/** Native date and time inputs, labelled, with plain-language errors. */
export function DateTimeFields({
  dateProps,
  timeProps,
  dateError,
  timeError,
  hint,
}: DateTimeFieldsProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 items-start gap-3">
        <Field label="Date" type="date" error={dateError} {...dateProps} />
        <Field label="Time" type="time" error={timeError} {...timeProps} />
      </div>
      {hint ? <p className="text-[15px] text-ink-muted">{hint}</p> : null}
    </div>
  );
}
