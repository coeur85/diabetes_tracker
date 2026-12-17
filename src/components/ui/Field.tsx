import { useId, type ComponentProps } from 'react';

type FieldProps = ComponentProps<'input'> & {
  label: string;
  /** Plain-language error shown under the input and linked with aria-describedby. */
  error?: string;
};

export function Field({ label, error, id, className = '', ...rest }: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={inputId} className="text-[17px] font-medium">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`h-14 w-full rounded-xl border-2 bg-paper px-4 text-[17px] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink ${
          error ? 'border-error' : 'border-ink-muted'
        } ${className}`}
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
