import { Link } from 'react-router';
import { toneBg } from '../../components/ui/tone';
import { formatTimeInZone, shiftDate, zonedDateParts } from '../../lib/datetime';
import { formatGlucose } from '../glucose/schema';
import { formatUnits } from '../insulin/schema';
import { MealSummary } from '../meals/MealSummary';
import { MEAL_CATEGORY_LABELS, mealItemsText } from '../meals/schema';
import type { ActivityItem } from './hooks';

function entryPath(item: ActivityItem): string {
  const base = item.kind === 'glucose' ? 'glucose' : item.kind === 'insulin' ? 'insulin' : 'meals';
  return `/${base}/${item.id}?from=/`;
}

function entryLabel(item: ActivityItem, time: string): string {
  switch (item.kind) {
    case 'glucose':
      return `${formatGlucose(item.value, item.unit)} at ${time}`;
    case 'insulin':
      return item.units === null
        ? `Insulin at ${time}`
        : `Insulin ${formatUnits(item.units)} at ${time}`;
    case 'meal':
      return `${MEAL_CATEGORY_LABELS[item.category]}: ${mealItemsText(item.description)} at ${time}`;
  }
}

/**
 * Entries, earliest first, as one continuous vertical line with a type-coloured node per entry.
 * The line is drawn in each row's node column, so rows butt together without gaps;
 * the first and last rows start and stop at their node so no line dangles.
 */
function Spine({ items }: { items: readonly ActivityItem[] }) {
  return (
    <ol>
      {items.map((item, index) => {
        const time = formatTimeInZone(item.occurred_at, item.time_zone);
        const first = index === 0;
        const last = index === items.length - 1;
        const line =
          first && last
            ? 'hidden'
            : first
              ? 'top-[28px] bottom-0'
              : last
                ? 'top-0 h-[28px]'
                : 'inset-y-0';
        return (
          <li key={`${item.kind}-${item.id}`}>
            <Link
              to={entryPath(item)}
              aria-label={entryLabel(item, time)}
              className="grid min-h-14 grid-cols-[5rem_0.75rem_1fr] gap-x-3 rounded-xl"
            >
              <span className="tabular py-3 text-[17px] leading-8 text-ink-muted">{time}</span>
              <span aria-hidden="true" className="relative">
                <span className={`absolute left-1/2 w-0.5 -translate-x-1/2 bg-hairline ${line}`} />
                <span
                  className={`absolute top-[22px] left-1/2 size-3 -translate-x-1/2 rounded-full ${toneBg[item.kind]}`}
                />
              </span>
              <span className="min-w-0 py-3">
                {item.kind === 'glucose' ? (
                  <span className="tabular text-[24px] leading-8 font-bold">
                    {formatGlucose(item.value, item.unit)}
                  </span>
                ) : item.kind === 'insulin' ? (
                  <span className="text-[17px] leading-8 font-bold">
                    Insulin
                    {item.units === null ? null : (
                      <span className="tabular"> · {formatUnits(item.units)}</span>
                    )}
                  </span>
                ) : (
                  <MealSummary category={item.category} description={item.description} />
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/** "Today", "Yesterday" or e.g. "Tue 15 Dec", for a YYYY-MM-DD local date. */
function dayHeading(key: string, today: string): string {
  if (key === today) return 'Today';
  if (key === shiftDate(today, -1)) return 'Yesterday';
  return new Intl.DateTimeFormat(undefined, {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(`${key}T00:00:00Z`));
}

/**
 * The entries as a spine, or, with `groupByDay`, one spine per local day under a small heading.
 * Each entry is grouped by its calendar date in its own recorded zone; `today` is the device's local date.
 */
export function ActivitySpine({
  items,
  groupByDay,
  today,
}: {
  items: readonly ActivityItem[];
  groupByDay: boolean;
  today: string;
}) {
  const groups: { date: string; items: ActivityItem[] }[] = [];
  for (const item of items) {
    const date = zonedDateParts(item.occurred_at, item.time_zone).date;
    const last = groups.at(-1);
    if (last && last.date === date) last.items.push(item);
    else groups.push({ date, items: [item] });
  }
  // Entries recorded in different zones can fall on different dates even within one local day.
  if (!groupByDay && groups.length < 2) return <Spine items={items} />;

  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => {
        const heading = dayHeading(group.date, today);
        // After travel a date can come round again, so key each run by its first entry too.
        const first = group.items[0];
        return (
          <section key={`${group.date}-${first?.kind}-${first?.id}`} aria-label={heading}>
            <h3 className="text-[17px] font-bold">{heading}</h3>
            <Spine items={group.items} />
          </section>
        );
      })}
    </div>
  );
}
