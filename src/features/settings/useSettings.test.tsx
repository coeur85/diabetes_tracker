import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import {
  periodSavesSettled,
  useSettings,
  useUpdateDashboardPeriod,
  useUpdateGlucoseUnit,
} from './useSettings';

const mocks = vi.hoisted(() => ({ maybeSingle: vi.fn(), upsert: vi.fn() }));
vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({
    from: () => ({
      select: () => ({ maybeSingle: mocks.maybeSingle }),
      upsert: (values: unknown) => ({ select: () => ({ single: () => mocks.upsert(values) }) }),
    }),
  }),
}));

const row = { user_id: 'u1', glucose_unit: 'mmol/L', dashboard_period: null };

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

describe('useUpdateDashboardPeriod', () => {
  beforeEach(() => {
    mocks.maybeSingle.mockReset().mockResolvedValue({ data: row, error: null });
    mocks.upsert
      .mockReset()
      .mockResolvedValue({ data: { ...row, dashboard_period: '1w' }, error: null });
  });

  it('saves only the period and updates the loaded settings', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(
      () => ({ settings: useSettings(), save: useUpdateDashboardPeriod() }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.settings.data).toEqual(row));
    await act(() => result.current.save.mutateAsync('1w'));
    expect(mocks.upsert).toHaveBeenCalledWith({ dashboard_period: '1w' });
    await waitFor(() =>
      expect(result.current.settings.data).toEqual({ ...row, dashboard_period: '1w' }),
    );
  });

  it('leaves an empty cache empty, e.g. when a save finishes after logging out', async () => {
    const { client, wrapper } = setup();
    const { result } = renderHook(() => useUpdateDashboardPeriod(), { wrapper });
    await act(() => result.current.mutateAsync('1w'));
    expect(client.getQueryData(['settings'])).toBeUndefined();
  });

  it("does not change another account's settings when a save finishes after switching", async () => {
    const { client, wrapper } = setup();
    const other = { ...row, user_id: 'u2' };
    client.setQueryData(['settings'], other);
    const { result } = renderHook(() => useUpdateDashboardPeriod(), { wrapper });
    await act(() => result.current.mutateAsync('1w'));
    expect(client.getQueryData(['settings'])).toEqual(other);

    const unit = renderHook(() => useUpdateGlucoseUnit(), { wrapper });
    await act(() => unit.result.current.mutateAsync('mmol/L'));
    expect(client.getQueryData(['settings'])).toEqual(other);
  });
});

describe('periodSavesSettled', () => {
  it('waits for the running save and the one queued behind it', async () => {
    const { client, wrapper } = setup();
    const finish: (() => void)[] = [];
    mocks.upsert.mockReset().mockImplementation(
      () =>
        new Promise((resolve) => {
          finish.push(() => resolve({ data: row, error: null }));
        }),
    );
    const { result } = renderHook(() => useUpdateDashboardPeriod(), { wrapper });
    act(() => {
      result.current.mutate('24h');
      result.current.mutate('1w');
    });
    const settled = vi.fn();
    // Longer than the test timeout, so this fails if only the timeout resolves it.
    const waiting = periodSavesSettled(client, 10_000).then(settled);

    await waitFor(() => expect(finish).toHaveLength(1));
    act(() => finish[0]!());
    await waitFor(() => expect(finish).toHaveLength(2));
    expect(mocks.upsert).toHaveBeenLastCalledWith({ dashboard_period: '1w' });
    expect(settled).not.toHaveBeenCalled();

    act(() => finish[1]!());
    await waiting;
  });

  it('gives up after the timeout', async () => {
    const { client, wrapper } = setup();
    mocks.upsert.mockReset().mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useUpdateDashboardPeriod(), { wrapper });
    act(() => result.current.mutate('1w'));
    await periodSavesSettled(client, 20);
    expect(client.isMutating()).toBe(1);
  });
});
