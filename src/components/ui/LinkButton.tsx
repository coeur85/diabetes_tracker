import { Link, type LinkProps } from 'react-router';
import { toneBg, type Tone } from './tone';

type LinkButtonProps = LinkProps & {
  tone?: Tone;
  variant?: 'primary' | 'secondary';
  /** 'default' is the 56px primary size; 'compact' is a 48px header action; 'tile' is a stacked icon-over-label quick action. */
  size?: 'default' | 'compact' | 'tile';
};

const SIZES = {
  default: 'h-14 w-full px-6',
  compact: 'h-12 px-5',
  tile: 'h-20 w-full flex-col gap-1 px-2',
} as const;

export function LinkButton({
  tone = 'glucose',
  variant = 'primary',
  size = 'default',
  className = '',
  ...rest
}: LinkButtonProps) {
  const look =
    variant === 'primary'
      ? `${toneBg[tone]} text-paper border-transparent`
      : 'bg-transparent text-ink border-ink-muted';
  const height = SIZES[size];
  return (
    <Link
      className={`inline-flex ${height} items-center justify-center rounded-xl border-2 text-[17px] font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink ${look} ${className}`}
      {...rest}
    />
  );
}
