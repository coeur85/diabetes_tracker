import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { formatInZone } from '../../lib/datetime';
import { renderRoutes } from '../../test-utils';
import { GlucoseChart } from './GlucoseChart';
import { resolvePeriod, rollingFetchRange, type PeriodOption } from './period';

const mocks = vi.hoisted(() => ({ fetchGlucoseInRange: vi.fn() }));
vi.mock('./api', () => mocks);
// The chart waits for settings; keep the test off the network.
vi.mock('../settings/useSettings', () => ({
  useSettings: () => ({ isPending: false, data: { glucose_unit: 'mg/dL' } }),
}));

const NOW = new Date();
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();
const reading = (id: string, h: number, value: number, unit = 'mg/dL', timeZone = zone) => ({
  id,
  occurred_at: hoursAgo(h),
  time_zone: timeZone,
  value,
  unit,
});

const CUSTOM = { from: '2026-01-01', to: '2026-01-07' };

function renderChart(option: PeriodOption = '36h', custom = CUSTOM, now = NOW) {
  const period = resolvePeriod(option, custom, now, zone);
  if (!period) throw new Error('invalid period');
  return renderRoutes([{ path: '/', element: <GlucoseChart period={period} /> }], '/');
}

beforeEach(() => {
  mocks.fetchGlucoseInRange.mockReset().mockResolvedValue([]);
});

describe('GlucoseChart', () => {
  it('fetches and plots the last 36 hours, yesterday included', async () => {
    mocks.fetchGlucoseInRange.mockResolvedValue([
      reading('old', 40, 300), // fetched (the range starts on the hour) but outside the window
      reading('yesterday', 30, 98),
      reading('recent', 1, 142),
      reading('other', 2, 7.2, 'mmol/L'),
    ]);
    renderChart();
    const chart = await screen.findByRole('group', {
      name: /^Glucose, last 36 hours: 2 readings in mg\/dL, lowest 98, highest 142, latest 142 at /,
    });
    expect(mocks.fetchGlucoseInRange).toHaveBeenCalledWith(rollingFetchRange(36, NOW));
    expect(within(chart).getAllByRole('button')).toHaveLength(2);
    expect(screen.getByText('Last 36 hours · mg/dL')).toBeInTheDocument();
    expect(screen.getByText('1 reading in mmol/L not shown')).toBeInTheDocument();
  });

  it('titles the chart with the selected period and fetches its range', async () => {
    renderChart('1w');
    expect(await screen.findByText('Last week · mg/dL')).toBeInTheDocument();
    expect(mocks.fetchGlucoseInRange).toHaveBeenCalledWith(rollingFetchRange(168, NOW));
    expect(
      screen.getByRole('group', { name: 'Glucose, last week: no readings in mg/dL' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Now')).toBeInTheDocument();
  });

  it('shows the dates of a custom range, fetches those days, and has no "Now" label', async () => {
    mocks.fetchGlucoseInRange.mockResolvedValue([
      reading('before', 24 * 30, 300),
      { ...reading('in', 0, 120), occurred_at: '2026-01-03T10:00:00.000Z' },
    ]);
    renderChart('custom', CUSTOM, new Date('2026-01-10T12:00:00Z'));
    const chart = await screen.findByRole('group', { name: /^Glucose, .*: 1 reading in mg\/dL/ });
    expect(within(chart).getAllByRole('button')).toHaveLength(1);
    expect(mocks.fetchGlucoseInRange).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Now')).not.toBeInTheDocument();
    expect(screen.getByText(/ – .* · mg\/dL$/)).toBeInTheDocument();
  });

  it('shows the value, date and time of a tapped point, and hides it on a second tap', async () => {
    const user = userEvent.setup();
    const tokyo = reading('g1', 30, 98, 'mg/dL', 'Asia/Tokyo');
    mocks.fetchGlucoseInRange.mockResolvedValue([tokyo, reading('g2', 1, 142)]);
    renderChart();
    // Shown in the zone it was recorded in.
    const when = formatInZone(tokyo.occurred_at, 'Asia/Tokyo');
    const point = await screen.findByRole('button', { name: `98 mg/dL, ${when}` });
    expect(screen.getByText('Tap a point to see its value and time.')).toBeInTheDocument();

    await user.click(point);
    expect(point).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('98 mg/dL')).toBeInTheDocument();
    expect(screen.getByText(`· ${when}`)).toBeInTheDocument();

    await user.click(point);
    expect(point).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Tap a point to see its value and time.')).toBeInTheDocument();
  });

  it('selects a point from the keyboard', async () => {
    const user = userEvent.setup();
    mocks.fetchGlucoseInRange.mockResolvedValue([reading('g1', 3, 120), reading('g2', 1, 142)]);
    renderChart();
    const second = await screen.findByRole('button', { name: /^142 mg\/dL, / });
    second.focus();
    await user.keyboard('{Enter}');
    expect(second).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('142 mg/dL')).toBeInTheDocument();
  });

  it('shows a placeholder when there are no readings in the window', async () => {
    mocks.fetchGlucoseInRange.mockResolvedValue([reading('old', 37, 100)]);
    renderChart();
    expect(await screen.findByText('No readings in this period')).toBeInTheDocument();
    expect(
      screen.getByRole('group', { name: 'Glucose, last 36 hours: no readings in mg/dL' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Tap a point to see its value and time.')).not.toBeInTheDocument();
  });

  it('offers a retry when the chart fails to load', async () => {
    const user = userEvent.setup();
    mocks.fetchGlucoseInRange.mockRejectedValueOnce(new Error('boom'));
    renderChart();
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No readings in this period')).toBeInTheDocument();
  });
});
