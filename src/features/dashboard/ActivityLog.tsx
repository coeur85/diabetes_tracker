import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { ListSkeleton } from '../../components/ui/ListSkeleton';
import { zonedDateParts } from '../../lib/datetime';
import { ActivitySpine } from './ActivitySpine';
import { activityCounts, usePeriodActivity } from './hooks';
import { spansDays, type ResolvedPeriod } from './period';

/** Everything logged in the period, earliest first, with day headings when it covers more than one day. */
export function ActivityLog({
  period,
  now,
  timeZone,
}: {
  period: ResolvedPeriod;
  now: Date;
  timeZone: string;
}) {
  const activity = usePeriodActivity(period);

  let body;
  if (activity.isPending) {
    body = <ListSkeleton rows={4} />;
  } else if (activity.isError || !activity.items) {
    body = <ErrorState onRetry={() => void activity.refetch()} />;
  } else if (activity.items.length === 0) {
    body = (
      <EmptyState
        title="Nothing logged in this period."
        // The add buttons are hidden when a custom period is chosen.
        description={
          period.id === 'custom' ? undefined : 'Use the buttons above to add your first entry.'
        }
      />
    );
  } else {
    body = (
      <>
        <p className="text-[17px] text-ink-muted">{activityCounts(activity.items)}</p>
        <ActivitySpine
          items={activity.items}
          groupByDay={spansDays(period.window, timeZone)}
          today={zonedDateParts(now.toISOString(), timeZone).date}
        />
      </>
    );
  }

  return (
    <section aria-labelledby="log-heading" className="flex flex-col gap-3">
      <h2 id="log-heading" className="text-[20px] font-bold">
        Log
      </h2>
      {body}
    </section>
  );
}
