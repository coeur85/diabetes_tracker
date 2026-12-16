import type { ReactNode } from 'react';
import { Link } from 'react-router';

interface PageHeaderProps {
  title: string;
  /** When set, shows a back link to this path. */
  backTo?: string;
  action?: ReactNode;
}

export function PageHeader({ title, backTo, action }: PageHeaderProps) {
  return (
    <header className="flex items-center gap-2">
      {backTo ? (
        <Link
          to={backTo}
          aria-label="Back"
          className="-ml-2 inline-flex size-12 shrink-0 items-center justify-center rounded-xl focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
      ) : null}
      <h1 className="flex-1 text-[28px] font-bold">{title}</h1>
      {action}
    </header>
  );
}
