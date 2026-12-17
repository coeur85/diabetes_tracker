import { screen, within } from '@testing-library/react';
import { renderRoutes } from '../../test-utils';
import DashboardPage from './DashboardPage';

const mocks = vi.hoisted(() => ({
  fetchLatestGlucose: vi.fn(),
  fetchLatestInsulin: vi.fn(),
  fetchGlucoseInRange: vi.fn(),
  fetchInsulinInRange: vi.fn(),
  fetchMealsInRange: vi.fn(),
}));
vi.mock('./api', () => mocks);
// The chart waits for settings; keep the test off the network.
vi.mock('../settings/useSettings', () => ({
  useSettings: () => ({ isPending: false, data: { glucose_unit: 'mg/dL' } }),
}));

const routes = [{ path: '/', element: <DashboardPage /> }];

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

beforeEach(() => {
  Object.values(mocks).forEach((m) => m.mockReset());
  mocks.fetchLatestGlucose.mockResolvedValue(null);
  mocks.fetchLatestInsulin.mockResolvedValue(null);
  mocks.fetchGlucoseInRange.mockResolvedValue([]);
  mocks.fetchInsulinInRange.mockResolvedValue([]);
  mocks.fetchMealsInRange.mockResolvedValue([]);
});

describe('DashboardPage', () => {
  it('shows empty states when nothing is logged', async () => {
    renderRoutes(routes, '/');
    expect(await screen.findByText('No readings yet')).toBeInTheDocument();
    expect(screen.getByText('No injections yet')).toBeInTheDocument();
    expect(await screen.findByText('Nothing logged today.')).toBeInTheDocument();
    expect(screen.getByText('Use the buttons above to add your first entry.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('shows the latest reading with its unit and a link to edit it', async () => {
    mocks.fetchLatestGlucose.mockResolvedValue({
      id: 'g1',
      occurred_at: ago(38),
      time_zone: zone,
      value: 142,
      unit: 'mg/dL',
    });
    mocks.fetchLatestInsulin.mockResolvedValue({
      id: 'i1',
      occurred_at: ago(5),
      time_zone: zone,
      units: 8,
    });
    renderRoutes(routes, '/');
    const link = await screen.findByRole('link', { name: /142/ });
    expect(link).toHaveAttribute('href', '/glucose/g1?from=/');
    expect(link).toHaveTextContent('mg/dL');
    expect(link).toHaveTextContent('38 min ago');
    expect(await screen.findByRole('link', { name: 'Insulin 8 units 5 min ago' })).toHaveAttribute(
      'href',
      '/insulin/i1?from=/',
    );
  });

  it('still shows an older injection logged without units', async () => {
    mocks.fetchLatestInsulin.mockResolvedValue({
      id: 'i1',
      occurred_at: ago(5),
      time_zone: zone,
      units: null,
    });
    renderRoutes(routes, '/');
    expect(await screen.findByRole('link', { name: 'Insulin 5 min ago' })).toBeInTheDocument();
  });

  it('has a settings link and three quick actions that return to the dashboard', async () => {
    renderRoutes(routes, '/');
    expect(screen.getByRole('heading', { level: 1, name: 'Today' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings');
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Glucose' })).toHaveAttribute(
      'href',
      '/glucose/new?from=/',
    );
    expect(screen.getByRole('link', { name: 'Insulin' })).toHaveAttribute(
      'href',
      '/insulin/new?from=/',
    );
    expect(screen.getByRole('link', { name: 'Meal' })).toHaveAttribute('href', '/meals/new?from=/');
    await screen.findByText('No readings yet');
  });

  it('lists today oldest first on the spine, with links and a count line', async () => {
    mocks.fetchGlucoseInRange.mockResolvedValue([
      { id: 'g1', occurred_at: ago(10), time_zone: zone, value: 142, unit: 'mg/dL' },
      { id: 'g2', occurred_at: ago(50), time_zone: zone, value: 98, unit: 'mg/dL' },
    ]);
    mocks.fetchInsulinInRange.mockResolvedValue([
      { id: 'i1', occurred_at: ago(30), time_zone: zone, units: 1 },
    ]);
    mocks.fetchMealsInRange.mockResolvedValue([
      {
        id: 'm1',
        occurred_at: ago(20),
        time_zone: zone,
        category: 'breakfast',
        description: 'Oats',
      },
    ]);
    renderRoutes(routes, '/');
    const list = await screen.findByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
    const links = within(list).getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/glucose/g2?from=/',
      '/insulin/i1?from=/',
      '/meals/m1?from=/',
      '/glucose/g1?from=/',
    ]);
    expect(links[0]?.getAttribute('aria-label')).toMatch(/^98 mg\/dL at /);
    expect(links[1]).toHaveTextContent('Insulin · 1 unit');
    expect(links[1]?.getAttribute('aria-label')).toMatch(/^Insulin 1 unit at /);
    expect(links[2]).toHaveTextContent('Breakfast');
    expect(links[2]).toHaveTextContent('Oats');
    expect(links[3]?.getAttribute('aria-label')).toMatch(/^142 mg\/dL at /);
    expect(screen.getByText('1 meal · 2 readings · 1 injection')).toBeInTheDocument();
  });

  it('shows each meal item on its own line and names the row with the items joined', async () => {
    mocks.fetchMealsInRange.mockResolvedValue([
      {
        id: 'm1',
        occurred_at: ago(20),
        time_zone: zone,
        category: 'breakfast',
        description: 'Eggs\n  Apple \n\nToast',
      },
    ]);
    renderRoutes(routes, '/');
    const link = await screen.findByRole('link', { name: /^Breakfast: Eggs, Apple, Toast at / });
    expect(link).toHaveAttribute('href', '/meals/m1?from=/');
    for (const item of ['Eggs', 'Apple', 'Toast']) {
      expect(within(link).getByText(item)).toBeInTheDocument();
    }
  });

  it("draws today's glucose chart with a summary, and counts readings in the other unit", async () => {
    mocks.fetchGlucoseInRange.mockResolvedValue([
      { id: 'g1', occurred_at: ago(10), time_zone: zone, value: 142, unit: 'mg/dL' },
      { id: 'g2', occurred_at: ago(50), time_zone: zone, value: 98, unit: 'mg/dL' },
      { id: 'g3', occurred_at: ago(30), time_zone: zone, value: 7.1, unit: 'mmol/L' },
    ]);
    mocks.fetchLatestGlucose.mockResolvedValue({
      id: 'g1',
      occurred_at: ago(10),
      time_zone: zone,
      value: 142,
      unit: 'mg/dL',
    });
    renderRoutes(routes, '/');
    const chart = await screen.findByRole('img', {
      name: /^Glucose today: 2 readings in mg\/dL, lowest 98, highest 142, latest 142 at /,
    });
    expect(chart.querySelectorAll('circle')).toHaveLength(2);
    expect(await screen.findByText('1 reading in mmol/L not shown')).toBeInTheDocument();
  });

  it('shows a placeholder in the chart when there are no readings today', async () => {
    renderRoutes(routes, '/');
    expect(await screen.findByText('No readings today')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Glucose today: no readings in mg/dL' }),
    ).toBeInTheDocument();
  });

  it('offers a retry when today fails to load', async () => {
    mocks.fetchMealsInRange.mockRejectedValue(new Error('boom'));
    renderRoutes(routes, '/');
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
