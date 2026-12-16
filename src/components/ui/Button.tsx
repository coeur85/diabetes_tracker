import type { ComponentProps } from 'react';
import { toneBg, type Tone } from './tone';

type Variant = 'primary' | 'secondary' | 'danger' | 'destructive';

type ButtonProps = ComponentProps<'button'> & {
  variant?: Variant;
  /** Accent colour of the primary variant (the feature's type colour). */
  tone?: Tone;
  /** Disables the button and marks it busy (prevents double submits). */
  loading?: boolean;
};

const variants: Record<Exclude<Variant, 'primary'>, string> = {
  secondary: 'bg-transparent text-ink border-ink-muted',
  danger: 'bg-transparent text-error border-error',
  /** Solid confirm button for irreversible actions. */
  destructive: 'bg-error text-paper border-transparent',
};

export function Button({
  variant = 'primary',
  tone = 'glucose',
  loading = false,
  disabled,
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  const look =
    variant === 'primary' ? `${toneBg[tone]} text-paper border-transparent` : variants[variant];
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex h-14 w-full items-center justify-center rounded-xl border-2 px-6 text-[17px] font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-60 ${look} ${className}`}
      {...rest}
    />
  );
}
