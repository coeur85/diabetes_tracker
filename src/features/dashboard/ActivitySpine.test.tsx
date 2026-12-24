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

describe('ActivitySpine meal nutrition', () => {
  it('shows nutrition values and adds them to the entry label', () => {
    renderSpine(
      [
        {
          kind: 'meal',
          id: 'm',
          occurred_at: '2026-12-17T08:00:00Z',
          time_zone: 'UTC',
          category: 'breakfast',
          description: 'Oats',
          carbs_g: 45,
          protein_g: null,
          fat_g: null,
          kcal: 300,
          nutrition_source: 'manual',
        },
      ],
      false,
    );
    expect(screen.getByText('45 g')).toBeInTheDocument();
    expect(screen.getByText('300 kcal')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Oats, carbs 45 g, 300 kcal at/ })).toBeInTheDocument();
  });
});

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
        // 10:00 on 17 Dec in UTC, and before it 16:30 on 16 Dec in Los Angeles.
        reading('b', '2026-12-17T10:00:00Z', 'UTC'),
        reading('a', '2026-12-17T00:30:00Z', 'America/Los_Angeles'),
      ],
      false,
    );
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual([
      'Today',
      'Yesterday',
    ]);
  });

  it("keeps a day's section, and focus inside it, when its oldest entry leaves the window", () => {
    const items = [
      reading('c', '2026-12-17T09:00:00Z', 'UTC'),
      reading('b', '2026-12-17T08:00:00Z', 'UTC'),
      reading('a', '2026-12-16T22:00:00Z', 'UTC'),
    ];
    const view = renderSpine(items, true);
    const sectionBefore = screen.getByRole('region', { name: 'Today' });
    const link = screen.getAllByRole('link')[0]!;
    link.focus();

    view.rerender(
      <MemoryRouter>
        <ActivitySpine items={items.slice(0, 1)} groupByDay={true} today="2026-12-17" />
      </MemoryRouter>,
    );
    // MemoryRouter re-renders its tree, so compare the section element, not just its text.
    expect(screen.getByRole('region', { name: 'Today' })).toBe(sectionBefore);
    expect(document.activeElement).toBe(link);
  });

  it("keeps each day's section, and focus inside it, when a newer entry arrives", () => {
    const items = [
      reading('b', '2026-12-17T08:00:00Z', 'UTC'),
      reading('a', '2026-12-16T22:00:00Z', 'UTC'),
    ];
    const view = renderSpine(items, true);
    const sectionBefore = screen.getByRole('region', { name: 'Yesterday' });
    const link = screen.getAllByRole('link')[1]!;
    link.focus();

    view.rerender(
      <MemoryRouter>
        <ActivitySpine
          items={[reading('c', '2026-12-17T09:00:00Z', 'UTC'), ...items]}
          groupByDay={true}
          today="2026-12-17"
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('region', { name: 'Yesterday' })).toBe(sectionBefore);
    expect(document.activeElement).toBe(link);
  });

  it('keeps a later run of a repeated date when an earlier run of that date leaves the window', () => {
    const items = [
      reading('c', '2026-12-17T09:00:00Z', 'UTC'), // 17 Dec
      reading('b', '2026-12-17T01:00:00Z', 'America/Los_Angeles'), // 16 Dec
      reading('a', '2026-12-17T00:00:00Z', 'UTC'), // 17 Dec
    ];
    const view = renderSpine(items, true);
    const sectionBefore = screen.getAllByRole('region', { name: 'Today' })[0];
    const link = screen.getAllByRole('link')[0]!;
    link.focus();

    view.rerender(
      <MemoryRouter>
        <ActivitySpine items={items.slice(0, 2)} groupByDay={true} today="2026-12-17" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('region', { name: 'Today' })).toBe(sectionBefore);
    expect(document.activeElement).toBe(link);
  });

  it('keeps a run for each repeat of a date after travel, with every entry shown', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderSpine(
      [
        reading('c', '2026-12-17T09:30:00Z', 'America/Los_Angeles'), // 17 Dec
        reading('b', '2026-12-17T01:30:00Z', 'America/Los_Angeles'), // 16 Dec
        reading('a', '2026-12-17T00:30:00Z', 'UTC'), // 17 Dec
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
