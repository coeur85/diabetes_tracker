import type { ComponentProps } from 'react';

type Variant = 'primary' | 'secondary';

type ButtonProps = ComponentProps<'button'> & {
  variant?: Variant;
  /** Disables the button and marks it busy (prevents double submits). */
  loading?: boolean;
};

const variants: Record<Variant, string> = {
  primary: 'bg-glucose text-paper border-transparent',
  secondary: 'bg-transparent text-ink border-ink-muted',
};

export function Button({
  variant = 'primary',
  loading = false,
  disabled,
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex h-14 w-full items-center justify-center rounded-xl border-2 px-6 text-[17px] font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-60 ${variants[variant]} ${className}`}
      {...rest}
    />
  );
}
