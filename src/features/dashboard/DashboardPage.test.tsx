import { fireEvent, screen, within } from '@testing-library/react';
import { Link } from 'react-router';
import userEvent from '@testing-library/user-event';
import { renderRoutes } from '../../test-utils';
import { reportRange } from '../report/report';
import DashboardPage from './DashboardPage';
import { rollingFetchRange } from './period';

const mocks = vi.hoisted(() => ({
  fetchLatestGlucose: vi.fn(),
  fetchLatestInsulin: vi.fn(),
  fetchGlucoseInRange: vi.fn(),
  fetchInsulinInRange: vi.fn(),
  fetchMealsInRange: vi.fn(),
}));
vi.mock('./api', () => mocks);
const settingsMocks = vi.hoisted(() => ({ useSettings: vi.fn(), savePeriod: vi.fn() }));
// The chart waits for settings; keep the test off the network.
vi.mock('../settings/useSettings', () => ({
  useSettings: settingsMocks.useSettings,
  useUpdateDashboardPeriod: () => ({ mutate: settingsMocks.savePeriod }),
}));

const routes = [{ path: '/', element: <DashboardPage /> }];

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

// A fixed clock (Date only, so waiting still works): the window and the day headings are exact.
const NOW = new Date(2026, 11, 17, 12, 0, 0);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  // The period choice is remembered in sessionStorage; each test starts from the default.
  sessionStorage.clear();
  settingsMocks.savePeriod.mockReset();
  settingsMocks.useSettings.mockReturnValue({
    isPending: false,
    data: { glucose_unit: 'mg/dL', dashboard_period: null },
  });
  Object.values(mocks).forEach((m) => m.mockReset());
  mocks.fetchLatestGlucose.mockResolvedValue(null);
  mocks.fetchLatestInsulin.mockResolvedValue(null);
  mocks.fetchGlucoseInRange.mockResolvedValue([]);
  mocks.fetchInsulinInRange.mockResolvedValue([]);
  mocks.fetchMealsInRange.mockResolvedValue([]);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DashboardPage', () => {
  it('shows empty states when nothing is logged', async () => {
    renderRoutes(routes, '/');
    expect(await screen.findByText('No readings yet')).toBeInTheDocument();
    expect(screen.getByText('No injections yet')).toBeInTheDocument();
    expect(await screen.findByText('Nothing logged in this period.')).toBeInTheDocument();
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
    expect(screen.getByRole('heading', { level: 1, name: 'Last' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Report' })).toHaveAttribute('href', '/report');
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

  it('lists the period newest first on the spine, with links and a count line', async () => {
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
    // The 36-hour window covers two days, so the day gets a heading.
    expect(screen.getByRole('heading', { level: 3, name: 'Today' })).toBeInTheDocument();
    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
    const links = within(list).getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/glucose/g1?from=/',
      '/meals/m1?from=/',
      '/insulin/i1?from=/',
      '/glucose/g2?from=/',
    ]);
    expect(links[3]?.getAttribute('aria-label')).toMatch(/^98 mg\/dL at /);
    expect(links[2]).toHaveTextContent('Insulin · 1 unit');
    expect(links[2]?.getAttribute('aria-label')).toMatch(/^Insulin 1 unit at /);
    expect(links[1]).toHaveTextContent('Breakfast');
    expect(links[1]).toHaveTextContent('Oats');
    expect(links[0]?.getAttribute('aria-label')).toMatch(/^142 mg\/dL at /);
    expect(screen.getByText('1 meal · 2 readings · 1 injection')).toBeInTheDocument();
  });

  it('keeps an entry logged a few minutes ahead on the log', async () => {
    mocks.fetchMealsInRange.mockResolvedValue([
      { id: 'm1', occurred_at: ago(-5), time_zone: zone, category: 'lunch', description: 'Rice' },
    ]);
    renderRoutes(routes, '/');
    const list = await screen.findByRole('list');
    expect(within(list).getByRole('link')).toHaveAttribute('href', '/meals/m1?from=/');
  });

  it('shows each meal item on its own line and names the row with the items joined', async () => {
    mocks.fetchMealsInRange.mockResolvedValue([
      {
        id: 'm1',
        occurred_at: ago(20),
        time_zone: zone,
        category: 'breakfast',
        description: 'Eggs\n  Apple \n\nToast',
        carbs_g: null,
        protein_g: null,
        fat_g: null,
        kcal: null,
        nutrition_source: null,
      },
    ]);
    renderRoutes(routes, '/');
    const link = await screen.findByRole('link', { name: /^Breakfast: Eggs, Apple, Toast at / });
    expect(link).toHaveAttribute('href', '/meals/m1?from=/');
    for (const item of ['Eggs', 'Apple', 'Toast']) {
      expect(within(link).getByText(item)).toBeInTheDocument();
    }
  });

  it('shows the glucose chart for the last 36 hours by default', async () => {
    renderRoutes(routes, '/');
    expect(
      await screen.findByRole('group', { name: 'Glucose, last 36 hours: no readings in mg/dL' }),
    ).toBeInTheDocument();
  });

  it('offers a retry when the log fails to load', async () => {
    mocks.fetchMealsInRange.mockRejectedValue(new Error('boom'));
    renderRoutes(routes, '/');
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  describe('period', () => {
    const select = () => screen.getByRole('combobox', { name: 'Period' });
    const lastRange = () =>
      mocks.fetchGlucoseInRange.mock.calls.at(-1)?.[0] as { start: string; end: string };

    it('defaults to 36 hours and offers the five options', async () => {
      renderRoutes(routes, '/');
      expect(select()).toHaveValue('36h');
      expect(
        within(select())
          .getAllByRole('option')
          .map((o) => o.textContent),
      ).toEqual(['24 hours', '36 hours', '2 days', '1 week', 'Period']);
      await screen.findByText('Nothing logged in this period.');
      expect(mocks.fetchGlucoseInRange).toHaveBeenCalledWith(rollingFetchRange(36, NOW));
      // The chart and the log share one glucose query.
      expect(mocks.fetchGlucoseInRange).toHaveBeenCalledTimes(1);
    });

    it('remembers the chosen period after opening an entry and coming back', async () => {
      mocks.fetchGlucoseInRange.mockResolvedValue([
        { id: 'g1', occurred_at: ago(30), time_zone: zone, value: 142, unit: 'mg/dL' },
      ]);
      const user = userEvent.setup();
      renderRoutes([...routes, { path: '/glucose/:id', element: <Link to="/">Back</Link> }], '/');
      await screen.findByRole('list');
      await user.selectOptions(select(), '1 week');

      await user.click(within(screen.getByRole('list')).getByRole('link', { name: /142/ }));
      await user.click(await screen.findByRole('link', { name: 'Back' }));

      expect(await screen.findByRole('combobox', { name: 'Period' })).toHaveValue('1w');
      expect(lastRange()).toEqual(rollingFetchRange(168, NOW));
    });

    it('starts from the period saved on the account, without fetching another one first', async () => {
      settingsMocks.useSettings.mockReturnValue({ isPending: true, data: undefined });
      const first = renderRoutes(routes, '/');
      await screen.findByText('No readings yet');
      expect(mocks.fetchGlucoseInRange).not.toHaveBeenCalled();
      first.unmount();

      settingsMocks.useSettings.mockReturnValue({
        isPending: false,
        data: { glucose_unit: 'mg/dL', dashboard_period: '1w' },
      });
      renderRoutes(routes, '/');
      expect(select()).toHaveValue('1w');
      await screen.findByText('Nothing logged in this period.');
      expect(mocks.fetchGlucoseInRange).toHaveBeenCalledTimes(1);
      expect(lastRange()).toEqual(rollingFetchRange(168, NOW));
    });

    it('uses the default when the settings cannot be loaded', async () => {
      settingsMocks.useSettings.mockReturnValue({ isPending: false, isError: true });
      renderRoutes(routes, '/');
      expect(select()).toHaveValue('36h');
      await screen.findByText('Nothing logged in this period.');
    });

    it('saves a chosen rolling period on the account, but not Period or its dates', async () => {
      const user = userEvent.setup();
      renderRoutes(routes, '/');
      await screen.findByText('Nothing logged in this period.');
      await user.selectOptions(select(), '1 week');
      expect(settingsMocks.savePeriod.mock.calls).toEqual([['1w']]);

      await user.selectOptions(select(), 'Period');
      fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-15' } });
      expect(settingsMocks.savePeriod).toHaveBeenCalledTimes(1);
    });

    it('remembers an edited date range', async () => {
      const user = userEvent.setup();
      const first = renderRoutes(routes, '/');
      await screen.findByText('No readings yet');
      await user.selectOptions(select(), 'Period');
      fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-15' } });
      first.unmount();

      renderRoutes(routes, '/');
      expect(select()).toHaveValue('custom');
      expect(screen.getByLabelText('From')).toHaveValue('2026-12-15');
      expect(screen.getByLabelText('To')).toHaveValue('2026-12-17');
    });

    it('refetches chart and log for the chosen rolling period', async () => {
      const user = userEvent.setup();
      renderRoutes(routes, '/');
      await screen.findByText('Nothing logged in this period.');

      await user.selectOptions(select(), '24 hours');
      expect(
        await screen.findByRole('group', { name: 'Glucose, last 24 hours: no readings in mg/dL' }),
      ).toBeInTheDocument();
      expect(lastRange()).toEqual(rollingFetchRange(24, NOW));
      expect(mocks.fetchInsulinInRange).toHaveBeenLastCalledWith(rollingFetchRange(24, NOW));
      expect(mocks.fetchMealsInRange).toHaveBeenLastCalledWith(rollingFetchRange(24, NOW));

      await user.selectOptions(select(), '1 week');
      expect(
        await screen.findByRole('group', { name: 'Glucose, last week: no readings in mg/dL' }),
      ).toBeInTheDocument();
      expect(lastRange()).toEqual(rollingFetchRange(168, NOW));
      expect(screen.getByRole('region', { name: 'Latest' })).toBeInTheDocument();
    });

    it('shows only the chart and log for a chosen date range', async () => {
      const user = userEvent.setup();
      renderRoutes(routes, '/');
      await screen.findByText('No readings yet');
      await user.selectOptions(select(), 'Period');

      expect(screen.getByLabelText('From')).toHaveValue('2026-12-11');
      expect(screen.getByLabelText('To')).toHaveValue('2026-12-17');
      expect(screen.queryByRole('region', { name: 'Latest' })).not.toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Add an entry' })).not.toBeInTheDocument();
      expect(await screen.findByText('Nothing logged in this period.')).toBeInTheDocument();
      expect(screen.queryByText('Use the buttons above to add your first entry.')).toBeNull();
      expect(lastRange()).toEqual(reportRange('2026-12-11', '2026-12-17', zone));
      expect(screen.queryByText('Now')).not.toBeInTheDocument();

      fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-15' } });
      expect(
        await screen.findByRole('group', { name: /^Glucose, (15 Dec|Dec 15)/ }),
      ).toBeInTheDocument();
      expect(lastRange()).toEqual(reportRange('2026-12-15', '2026-12-17', zone));
    });

    it('defaults Period to the week ending today even after the page stays open overnight', async () => {
      const user = userEvent.setup();
      renderRoutes(routes, '/');
      await screen.findByText('No readings yet');
      vi.setSystemTime(new Date(2026, 11, 18, 9, 0, 0));
      // useNow re-reads the clock when the window regains focus.
      fireEvent(window, new Event('focus'));
      await user.selectOptions(select(), 'Period');

      expect(screen.getByLabelText('From')).toHaveValue('2026-12-12');
      expect(screen.getByLabelText('To')).toHaveValue('2026-12-18');
    });

    it('shows an error and fetches nothing for an invalid range', async () => {
      const user = userEvent.setup();
      renderRoutes(routes, '/');
      await screen.findByText('Nothing logged in this period.');
      await user.selectOptions(select(), 'Period');
      await screen.findByLabelText('From');
      mocks.fetchGlucoseInRange.mockClear();

      fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-17' } });
      fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-10' } });
      expect(
        screen.getByText('The start date must be on or before the end date'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: /^Glucose/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Log' })).not.toBeInTheDocument();

      mocks.fetchGlucoseInRange.mockClear();
      fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-10-01' } });
      expect(screen.getByText('Choose up to 31 days')).toBeInTheDocument();
      expect(mocks.fetchGlucoseInRange).not.toHaveBeenCalled();
    });

    it('puts a day heading above each day of a multi-day log, and none for a single day', async () => {
      const user = userEvent.setup();
      const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();
      mocks.fetchGlucoseInRange.mockResolvedValue([
        { id: 'g1', occurred_at: hoursAgo(1), time_zone: zone, value: 142, unit: 'mg/dL' },
        { id: 'g2', occurred_at: hoursAgo(20), time_zone: zone, value: 98, unit: 'mg/dL' },
        { id: 'g3', occurred_at: hoursAgo(60), time_zone: zone, value: 110, unit: 'mg/dL' },
      ]);
      renderRoutes(routes, '/');
      await screen.findAllByRole('list');
      // 36 hours back from noon: g3 (60 h) is outside, g2 is yesterday, g1 today.
      const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
      expect(headings).toEqual(['Today', 'Yesterday']);

      await user.selectOptions(select(), 'Period');
      fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-17' } });
      await screen.findByRole('list');
      expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(0);
      expect(screen.getByText('1 reading')).toBeInTheDocument();
    });
  });
});
