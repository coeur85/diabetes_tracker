import { Link } from 'react-router';
import { Field } from '../../components/ui/Field';
import {
  GlucoseIcon,
  InsulinIcon,
  MealIcon,
  ReportIcon,
  SettingsIcon,
} from '../../components/ui/Icons';
import { LinkButton } from '../../components/ui/LinkButton';
import { ListSkeleton } from '../../components/ui/ListSkeleton';
import { currentTimeZone, formatRelative, zonedDateParts } from '../../lib/datetime';
import { useNow } from '../../lib/useNow';
import { glucoseValueText } from '../glucose/schema';
import { formatUnits } from '../insulin/schema';
import { ActivityLog } from './ActivityLog';
import { GlucoseChart } from './GlucoseChart';
import { useLatestGlucose, useLatestInjection } from './hooks';
import {
  PERIOD_OPTIONS,
  defaultCustomRange,
  resolvePeriod,
  validateCustomRange,
  type PeriodOption,
} from './period';
import { RefreshButton } from './RefreshButton';
import { usePeriodSelection } from './usePeriodSelection';

const FROM = '?from=/';

export default function DashboardPage() {
  const now = useNow();
  const glucose = useLatestGlucose();
  const injection = useLatestInjection();
  const timeZone = currentTimeZone();
  const today = zonedDateParts(now.toISOString(), timeZone).date;
  // Remembered when opening an entry and coming back, and (except a custom range) saved on the account.
  const { option, setOption, edited, setEdited, isPending } = usePeriodSelection();
  // Null until the dates are edited, so the default range follows "today" if the page stays open overnight.
  const custom = edited ?? defaultCustomRange(today);
  const isCustom = option === 'custom';
  const errors = isCustom ? validateCustomRange(custom, today) : {};
  const period = isPending ? null : resolvePeriod(option, custom, now, timeZone);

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
          <h1 className="text-[28px] font-bold">Last</h1>
          <label htmlFor="period" className="sr-only">
            Period
          </label>
          <select
            id="period"
            value={option}
            onChange={(event) => setOption(event.target.value as PeriodOption)}
            className="mt-1 h-12 rounded-xl border-2 border-ink-muted bg-paper px-3 text-[17px] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {PERIOD_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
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

      {isCustom ? (
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="From"
            type="date"
            value={custom.from}
            error={errors.from}
            onChange={(event) => setEdited({ ...custom, from: event.target.value })}
          />
          <Field
            label="To"
            type="date"
            value={custom.to}
            error={errors.to}
            onChange={(event) => setEdited({ ...custom, to: event.target.value })}
          />
        </div>
      ) : null}

      {isPending ? <ListSkeleton rows={4} /> : null}
      {period ? <GlucoseChart period={period} /> : null}

      {isCustom ? null : (
        <>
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
        </>
      )}

      {period ? <ActivityLog period={period} now={now} timeZone={timeZone} /> : null}
    </div>
  );
}
