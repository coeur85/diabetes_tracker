import type { ReactNode } from 'react';
import { currentTimeZone, zonedDateParts } from '../../lib/datetime';

interface DayGroupedListProps<T> {
  items: readonly T[];
  getKey: (item: T) => string;
  getOccurredAt: (item: T) => string;
  /** Each item is grouped by its calendar date in its own recorded zone. */
  getTimeZone: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  /** Zone that defines "today". Defaults to the device zone. */
  timeZone?: string;
  /** For tests. */
  now?: Date;
}

function shiftDay(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function dayHeading(key: string, today: string): string {
  if (key === today) return 'Today';
  if (key === shiftDay(today, -1)) return 'Yesterday';
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(undefined, {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: y === Number(today.slice(0, 4)) ? undefined : 'numeric',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** Groups already-sorted items under day headings: "Today", "Yesterday" or a formatted date. */
export function DayGroupedList<T>({
  items,
  getKey,
  getOccurredAt,
  getTimeZone,
  renderItem,
  timeZone = currentTimeZone(),
  now = new Date(),
}: DayGroupedListProps<T>) {
  const today = zonedDateParts(now.toISOString(), timeZone).date;

  const groups: { key: string; items: T[] }[] = [];
  for (const item of items) {
    const key = zonedDateParts(getOccurredAt(item), getTimeZone(item)).date;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(item);
    else groups.push({ key, items: [item] });
  }

  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => {
        const heading = dayHeading(group.key, today);
        return (
          <section key={group.key} aria-label={heading}>
            <h2 className="mb-2 text-[20px] font-bold">{heading}</h2>
            <ul className="flex flex-col gap-2">
              {group.items.map((item) => (
                <li key={getKey(item)}>{renderItem(item)}</li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
