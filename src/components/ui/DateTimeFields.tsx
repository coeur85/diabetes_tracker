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
      {/* minmax(0, …) tracks (Field makes the inputs min-w-0): native date/time inputs have a wide intrinsic minimum that would overflow on phones. */}
      <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-start gap-3">
        <Field label="Date" type="date" error={dateError} {...dateProps} />
        <Field label="Time" type="time" error={timeError} {...timeProps} />
      </div>
      {hint ? <p className="text-[15px] text-ink-muted">{hint}</p> : null}
    </div>
  );
}
