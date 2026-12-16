import { Link } from 'react-router';
import { toneBg } from '../../components/ui/tone';
import { formatTimeInZone } from '../../lib/datetime';
import { formatGlucose } from '../glucose/schema';
import { MEAL_CATEGORY_LABELS } from '../meals/schema';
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
      return `Insulin at ${time}`;
    case 'meal':
      return `${MEAL_CATEGORY_LABELS[item.category]}: ${item.description} at ${time}`;
  }
}

/**
 * Today's entries as one continuous vertical line with a type-coloured node per entry.
 * The line is drawn in each row's node column, so rows butt together without gaps;
 * the first and last rows start and stop at their node so no line dangles.
 */
export function TodaySpine({ items }: { items: readonly ActivityItem[] }) {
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
                  <span className="text-[17px] leading-8 font-bold">Insulin</span>
                ) : (
                  <span className="line-clamp-2 py-1 text-[17px] leading-6">
                    <span className="font-bold">{MEAL_CATEGORY_LABELS[item.category]}</span>
                    {' · '}
                    {item.description}
                  </span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
