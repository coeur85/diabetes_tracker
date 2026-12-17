import { useId, type ComponentProps } from 'react';

type TextAreaProps = ComponentProps<'textarea'> & {
  label: string;
  error?: string;
  /** Short usage hint shown above the field, linked with aria-describedby. */
  hint?: string;
  /** Small note under the field, e.g. a character count. */
  note?: string;
};

export function TextArea({ label, error, hint, note, id, className = '', ...rest }: TextAreaProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const noteId = `${inputId}-note`;
  const hintId = `${inputId}-hint`;
  const describedBy = [hint ? hintId : null, error ? errorId : null, note ? noteId : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-[17px] font-medium">
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="text-[15px] text-ink-muted">
          {hint}
        </p>
      ) : null}
      <textarea
        id={inputId}
        rows={4}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={`min-h-28 w-full rounded-xl border-2 bg-paper px-4 py-3 text-[17px] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink ${
          error ? 'border-error' : 'border-ink-muted'
        } ${className}`}
        {...rest}
      />
      {note ? (
        <p id={noteId} className="tabular text-right text-[15px] text-ink-muted">
          {note}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-[15px] text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
