import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { formatInZone } from '../../lib/datetime';
import { renderRoutes } from '../../test-utils';
import { chartFetchRange } from './chart';
import { GlucoseChart } from './GlucoseChart';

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

function renderChart() {
  return renderRoutes([{ path: '/', element: <GlucoseChart now={NOW} /> }], '/');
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
    expect(mocks.fetchGlucoseInRange).toHaveBeenCalledWith(chartFetchRange(NOW));
    expect(within(chart).getAllByRole('button')).toHaveLength(2);
    expect(screen.getByText('Last 36 hours · mg/dL')).toBeInTheDocument();
    expect(screen.getByText('1 reading in mmol/L not shown')).toBeInTheDocument();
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
    expect(await screen.findByText('No readings in the last 36 hours')).toBeInTheDocument();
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
    expect(await screen.findByText('No readings in the last 36 hours')).toBeInTheDocument();
  });
});
