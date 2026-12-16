import { render, screen, within } from '@testing-library/react';
import { DayGroupedList } from './DayGroupedList';

interface Item {
  id: string;
  at: string;
  zone: string;
}

const items: Item[] = [
  { id: 'a', at: '2026-12-17T09:00:00Z', zone: 'UTC' },
  { id: 'b', at: '2026-12-17T07:00:00Z', zone: 'UTC' },
  { id: 'c', at: '2026-12-16T20:00:00Z', zone: 'UTC' },
  { id: 'd', at: '2026-12-10T08:00:00Z', zone: 'UTC' },
  // 23:30 UTC on the 16th is already the 17th in Tokyo: grouped by the record's own zone.
  { id: 'e', at: '2026-12-16T23:30:00Z', zone: 'Asia/Tokyo' },
];

describe('DayGroupedList', () => {
  it('groups by local date with Today, Yesterday and formatted headings', () => {
    render(
      <DayGroupedList
        items={items.slice(0, 4)}
        getKey={(i) => i.id}
        getOccurredAt={(i) => i.at}
        getTimeZone={(i) => i.zone}
        renderItem={(i) => <span>item {i.id}</span>}
        timeZone="UTC"
        now={new Date('2026-12-17T12:00:00Z')}
      />,
    );
    const today = screen.getByRole('region', { name: 'Today' });
    expect(within(today).getAllByRole('listitem')).toHaveLength(2);
    expect(within(today).getByText('item a')).toBeInTheDocument();
    expect(within(today).getByText('item b')).toBeInTheDocument();

    const yesterday = screen.getByRole('region', { name: 'Yesterday' });
    expect(within(yesterday).getByText('item c')).toBeInTheDocument();

    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toHaveLength(3);
    expect(headings[2]).toMatch(/10/);
    expect(headings[2]).toMatch(/December/);
  });

  it('groups each record by the date in its own time zone', () => {
    render(
      <DayGroupedList
        items={[items[4] as Item]}
        getKey={(i) => i.id}
        getOccurredAt={(i) => i.at}
        getTimeZone={(i) => i.zone}
        renderItem={(i) => <span>item {i.id}</span>}
        timeZone="UTC"
        now={new Date('2026-12-17T12:00:00Z')}
      />,
    );
    expect(screen.getByRole('region', { name: 'Today' })).toBeInTheDocument();
  });
});
