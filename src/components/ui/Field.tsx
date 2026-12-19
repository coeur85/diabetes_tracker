import { useId, type ComponentProps } from 'react';

type FieldProps = ComponentProps<'input'> & {
  label: string;
  /** Plain-language error shown under the input and linked with aria-describedby. */
  error?: string;
};

// Native date/time inputs have a wide intrinsic minimum width (overflowing narrow grid columns on phones)
// and WebKit gives them its own appearance; make them shrink and look like the other fields.
const NATIVE_PICKER = new Set(['date', 'time', 'datetime-local', 'month', 'week']);

export function Field({ label, error, id, type, className = '', ...rest }: FieldProps) {
  const autoId = useId();
  const picker =
    type !== undefined && NATIVE_PICKER.has(type) ? 'block min-w-0 appearance-none px-3' : 'px-4';
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={inputId} className="text-[17px] font-medium">
        {label}
      </label>
      <input
        id={inputId}
        type={type}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`h-14 w-full rounded-xl border-2 bg-paper text-[17px] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink ${
          error ? 'border-error' : 'border-ink-muted'
        } ${picker} ${className}`}
        {...rest}
      />
      {error ? (
        <p id={errorId} className="text-[15px] text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
