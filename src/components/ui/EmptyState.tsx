import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-hairline px-5 py-10 text-center">
      <p className="text-[20px] font-bold">{title}</p>
      {description ? <p className="text-ink-muted">{description}</p> : null}
      {action ? <div className="mt-2 w-full">{action}</div> : null}
    </div>
  );
}
