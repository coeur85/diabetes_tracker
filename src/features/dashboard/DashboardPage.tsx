import { Link } from 'react-router';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import {
  GlucoseIcon,
  InsulinIcon,
  MealIcon,
  ReportIcon,
  SettingsIcon,
} from '../../components/ui/Icons';
import { LinkButton } from '../../components/ui/LinkButton';
import { ListSkeleton } from '../../components/ui/ListSkeleton';
import { formatRelative } from '../../lib/datetime';
import { useNow } from '../../lib/useNow';
import { glucoseValueText } from '../glucose/schema';
import { formatUnits } from '../insulin/schema';
import { activityCounts, useLatestGlucose, useLatestInjection, useTodayActivity } from './hooks';
import { GlucoseChart } from './GlucoseChart';
import { RefreshButton } from './RefreshButton';
import { TodaySpine } from './TodaySpine';

const FROM = '?from=/';

export default function DashboardPage() {
  const now = useNow();
  const glucose = useLatestGlucose();
  const injection = useLatestInjection();
  const today = useTodayActivity(now);

  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(now);

  let spine;
  if (today.isPending) {
    spine = <ListSkeleton rows={4} />;
  } else if (today.isError || !today.items) {
    spine = <ErrorState onRetry={() => void today.refetch()} />;
  } else if (today.items.length === 0) {
    spine = (
      <EmptyState
        title="Nothing logged today."
        description="Use the buttons above to add your first entry."
      />
    );
  } else {
    spine = (
      <>
        <p className="text-[17px] text-ink-muted">{activityCounts(today.items)}</p>
        <TodaySpine items={today.items} />
      </>
    );
  }

  let latestReading;
  if (glucose.isPending) {
    latestReading = (
      <div
        role="status"
        aria-label="Loading latest reading"
        className="h-[72px] animate-pulse rounded-xl bg-hairline"
      />
    );
  } else if (glucose.data) {
    latestReading = (
      <Link
        to={`/glucose/${glucose.data.id}${FROM}`}
        className="-mx-2 flex min-h-14 flex-col rounded-xl px-2 py-1"
      >
        <span className="tabular text-[48px] leading-tight font-bold">
          {glucoseValueText(glucose.data.value, glucose.data.unit)}{' '}
          <span className="text-[20px] font-medium text-ink-muted">{glucose.data.unit}</span>
        </span>
        <span className="text-[17px] text-ink-muted">
          {formatRelative(glucose.data.occurred_at, now, glucose.data.time_zone)}
        </span>
      </Link>
    );
  } else if (glucose.isError) {
    latestReading = <p className="text-[17px] text-error">Could not load your latest reading.</p>;
  } else {
    latestReading = <p className="text-[20px] font-bold">No readings yet</p>;
  }

  let latestInjection;
  if (injection.isPending) {
    latestInjection = <span className="text-ink-muted">Loading…</span>;
  } else if (injection.data) {
    latestInjection = (
      <Link
        to={`/insulin/${injection.data.id}${FROM}`}
        className="inline-flex min-h-12 items-center rounded-xl"
      >
        Insulin{injection.data.units === null ? '' : ` ${formatUnits(injection.data.units)}`}{' '}
        {formatRelative(injection.data.occurred_at, now, injection.data.time_zone)}
      </Link>
    );
  } else if (injection.isError) {
    latestInjection = <span className="text-error">Could not load your latest injection.</span>;
  } else {
    latestInjection = <span className="text-ink-muted">No injections yet</span>;
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-start gap-2">
        <div className="flex-1">
          <h1 className="text-[28px] font-bold">Today</h1>
          <p className="text-[17px] text-ink-muted">{dateLabel}</p>
        </div>
        <RefreshButton />
        <Link
          to="/report"
          aria-label="Report"
          className="inline-flex size-12 items-center justify-center rounded-xl"
        >
          <ReportIcon />
        </Link>
        <Link
          to="/settings"
          aria-label="Settings"
          className="-mr-2 inline-flex size-12 items-center justify-center rounded-xl"
        >
          <SettingsIcon />
        </Link>
      </header>

      <GlucoseChart now={now} />

      <section aria-label="Latest" className="flex flex-col gap-2">
        {latestReading}
        <p className="text-[17px]">{latestInjection}</p>
      </section>

      <section aria-label="Add an entry" className="grid grid-cols-3 gap-3">
        <LinkButton to={`/glucose/new${FROM}`} tone="glucose" size="tile">
          <GlucoseIcon />
          Glucose
        </LinkButton>
        <LinkButton to={`/insulin/new${FROM}`} tone="insulin" size="tile">
          <InsulinIcon />
          Insulin
        </LinkButton>
        <LinkButton to={`/meals/new${FROM}`} tone="meal" size="tile">
          <MealIcon />
          Meal
        </LinkButton>
      </section>

      <section aria-labelledby="today-heading" className="flex flex-col gap-3">
        <h2 id="today-heading" className="text-[20px] font-bold">
          Today&apos;s log
        </h2>
        {spine}
      </section>
    </div>
  );
}
