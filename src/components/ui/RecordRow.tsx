import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { toneBg, type Tone } from './tone';

interface RecordRowProps {
  to: string;
  tone: Tone;
  /** Already formatted in the record's own zone. */
  time: string;
  /** Accessible name when the visible text alone would run together. */
  label?: string;
  children: ReactNode;
}

/** One tappable history row: time, type-coloured dot, content. 56px tall at minimum. */
export function RecordRow({ to, tone, time, label, children }: RecordRowProps) {
  return (
    <Link
      to={to}
      aria-label={label}
      className="flex min-h-14 items-center gap-3 rounded-xl border-2 border-hairline px-4 py-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      <span className="tabular w-[4.5rem] shrink-0 text-[17px] text-ink-muted">{time}</span>
      <span aria-hidden="true" className={`size-3 shrink-0 rounded-full ${toneBg[tone]}`} />
      <span className="min-w-0 flex-1">{children}</span>
    </Link>
  );
}
