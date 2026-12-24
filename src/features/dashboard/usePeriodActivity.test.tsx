import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { usePeriodActivity } from './hooks';
import { resolvePeriod } from './period';

const mocks = vi.hoisted(() => ({
  fetchLatestGlucose: vi.fn(),
  fetchLatestInsulin: vi.fn(),
  fetchGlucoseInRange: vi.fn(),
  fetchInsulinInRange: vi.fn(),
  fetchMealsInRange: vi.fn(),
}));
vi.mock('./api', () => mocks);

const NO_CUSTOM = { from: '', to: '' };

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('usePeriodActivity', () => {
  it("keeps every type's rows on screen while a rolling window loads its next hour", async () => {
    const at = '2026-12-17T11:30:00.000Z';
    mocks.fetchGlucoseInRange.mockResolvedValue([
      { id: 'g1', occurred_at: at, time_zone: 'UTC', value: 100, unit: 'mg/dL' },
    ]);
    mocks.fetchInsulinInRange.mockResolvedValue([
      { id: 'i1', occurred_at: at, time_zone: 'UTC', units: 3 },
    ]);
    mocks.fetchMealsInRange.mockResolvedValue([
      { id: 'm1', occurred_at: at, time_zone: 'UTC', category: 'lunch', description: 'Rice' },
    ]);

    const periodAt = (iso: string) => resolvePeriod('36h', NO_CUSTOM, new Date(iso), 'UTC')!;
    const { result, rerender } = renderHook(({ period }) => usePeriodActivity(period), {
      wrapper,
      initialProps: { period: periodAt('2026-12-17T12:00:00Z') },
    });
    await waitFor(() => expect(result.current.items).toHaveLength(3));

    // The next hour's fetches never settle: the previous rows must stay, without a skeleton.
    const never = () => new Promise(() => {});
    mocks.fetchGlucoseInRange.mockImplementation(never);
    mocks.fetchInsulinInRange.mockImplementation(never);
    mocks.fetchMealsInRange.mockImplementation(never);
    rerender({ period: periodAt('2026-12-17T13:00:00Z') });

    expect(mocks.fetchInsulinInRange).toHaveBeenCalledTimes(2);
    expect(result.current.isPending).toBe(false);
    expect(result.current.items?.map((item) => item.id)).toEqual(['m1', 'i1', 'g1']);
  });
});
