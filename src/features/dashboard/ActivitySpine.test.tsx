import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ActivitySpine } from './ActivitySpine';
import type { ActivityItem } from './hooks';

function reading(id: string, occurred_at: string, time_zone: string): ActivityItem {
  return { kind: 'glucose', id, occurred_at, time_zone, value: 100, unit: 'mg/dL' };
}

function renderSpine(items: ActivityItem[], groupByDay: boolean) {
  return render(
    <MemoryRouter>
      <ActivitySpine items={items} groupByDay={groupByDay} today="2026-12-17" />
    </MemoryRouter>,
  );
}

describe('ActivitySpine', () => {
  it('shows no headings for a single day when not grouping', () => {
    renderSpine(
      [reading('a', '2026-12-17T08:00:00Z', 'UTC'), reading('b', '2026-12-17T12:00:00Z', 'UTC')],
      false,
    );
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });

  it('adds headings when entries recorded in other zones fall on different dates', () => {
    renderSpine(
      [
        // 16:30 on 16 Dec in Los Angeles, then 10:00 on 17 Dec in UTC.
        reading('a', '2026-12-17T00:30:00Z', 'America/Los_Angeles'),
        reading('b', '2026-12-17T10:00:00Z', 'UTC'),
      ],
      false,
    );
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual([
      'Yesterday',
      'Today',
    ]);
  });

  it('keeps a run for each repeat of a date after travel, with every entry shown', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderSpine(
      [
        reading('a', '2026-12-17T00:30:00Z', 'UTC'), // 17 Dec
        reading('b', '2026-12-17T01:30:00Z', 'America/Los_Angeles'), // 16 Dec
        reading('c', '2026-12-17T09:30:00Z', 'America/Los_Angeles'), // 17 Dec
      ],
      true,
    );
    const sections = screen.getAllByRole('region');
    expect(sections.map((s) => within(s).getByRole('heading').textContent)).toEqual([
      'Today',
      'Yesterday',
      'Today',
    ]);
    expect(screen.getAllByRole('link')).toHaveLength(3);
    // No duplicate-key warning from React.
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});
