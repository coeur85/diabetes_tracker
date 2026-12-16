import type { ReactNode } from 'react';
import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';
import type { Page } from '../../lib/keyset';
import { Button } from './Button';
import { DayGroupedList } from './DayGroupedList';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { LinkButton } from './LinkButton';
import { ListSkeleton } from './ListSkeleton';
import { PageHeader } from './PageHeader';
import type { Tone } from './tone';

interface RecordListViewProps<T> {
  title: string;
  tone: Tone;
  newPath: string;
  /** e.g. "Add reading" */
  addLabel: string;
  /** e.g. "No readings yet." */
  emptyTitle: string;
  emptyDescription: string;
  query: UseInfiniteQueryResult<InfiniteData<Page<T>>>;
  getKey: (item: T) => string;
  getOccurredAt: (item: T) => string;
  getTimeZone: (item: T) => string;
  renderRow: (item: T) => ReactNode;
}

/** Shared list screen: header with Add, day-grouped rows, "Show earlier", and all load states. */
export function RecordListView<T>({
  title,
  tone,
  newPath,
  addLabel,
  emptyTitle,
  emptyDescription,
  query,
  getKey,
  getOccurredAt,
  getTimeZone,
  renderRow,
}: RecordListViewProps<T>) {
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  let body: ReactNode;
  if (query.isPending) {
    body = <ListSkeleton />;
  } else if (query.isError && !query.data) {
    body = <ErrorState onRetry={() => void query.refetch()} />;
  } else if (items.length === 0) {
    body = (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={
          <LinkButton to={newPath} tone={tone}>
            {addLabel}
          </LinkButton>
        }
      />
    );
  } else {
    body = (
      <>
        <DayGroupedList
          items={items}
          getKey={getKey}
          getOccurredAt={getOccurredAt}
          getTimeZone={getTimeZone}
          renderItem={renderRow}
        />
        {query.isFetchNextPageError ? (
          <p role="alert" className="text-error">
            Could not load earlier entries. Try again.
          </p>
        ) : null}
        {query.hasNextPage ? (
          <Button
            variant="secondary"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {query.isFetchingNextPage ? 'Loading…' : 'Show earlier'}
          </Button>
        ) : null}
      </>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 p-4">
      <PageHeader
        title={title}
        backTo="/"
        action={
          <LinkButton to={newPath} tone={tone} size="compact">
            Add
          </LinkButton>
        }
      />
      {body}
    </main>
  );
}
