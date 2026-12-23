import { screen, waitFor } from '@testing-library/react';
import { renderRoutes } from '../../test-utils';
import DashboardPage from './DashboardPage';

// Unlike DashboardPage.test.tsx, this uses the real settings hooks: the dashboard and the chart
// share one settings query, and how it loads decides what is shown.
const mocks = vi.hoisted(() => ({
  fetchLatestGlucose: vi.fn(),
  fetchLatestInsulin: vi.fn(),
  fetchGlucoseInRange: vi.fn(),
  fetchInsulinInRange: vi.fn(),
  fetchMealsInRange: vi.fn(),
}));
vi.mock('./api', () => mocks);
const maybeSingle = vi.hoisted(() => vi.fn());
vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({ from: () => ({ select: () => ({ maybeSingle }) }) }),
}));

const routes = [{ path: '/', element: <DashboardPage /> }];

beforeEach(() => {
  sessionStorage.clear();
  maybeSingle.mockReset();
  mocks.fetchLatestGlucose.mockResolvedValue(null);
  mocks.fetchLatestInsulin.mockResolvedValue(null);
  for (const fetch of [
    mocks.fetchGlucoseInRange,
    mocks.fetchInsulinInRange,
    mocks.fetchMealsInRange,
  ]) {
    fetch.mockReset().mockResolvedValue([]);
  }
});

describe('DashboardPage with loading settings', () => {
  it('waits for the saved period, then shows it', async () => {
    let resolve!: (value: unknown) => void;
    maybeSingle.mockReturnValue(new Promise((r) => (resolve = r)));
    renderRoutes(routes, '/');
    await screen.findByText('No readings yet');
    expect(mocks.fetchGlucoseInRange).not.toHaveBeenCalled();

    resolve({
      data: { user_id: 'u1', glucose_unit: 'mg/dL', dashboard_period: '1w' },
      error: null,
    });
    expect(await screen.findByText('Nothing logged in this period.')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Period' })).toHaveValue('1w');
    expect(mocks.fetchGlucoseInRange).toHaveBeenCalledTimes(1);
  });

  it('keeps the default period on screen while failed settings are retried', async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: new Error('boom') });
    // The chart mounts after the failure and asks for the settings again; that never settles.
    maybeSingle.mockReturnValue(new Promise(() => {}));
    renderRoutes(routes, '/');
    await waitFor(() => expect(maybeSingle).toHaveBeenCalledTimes(2));

    expect(await screen.findByText('Nothing logged in this period.')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Period' })).toHaveValue('36h');
  });
});
