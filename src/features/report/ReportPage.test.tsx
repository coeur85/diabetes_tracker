import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoutes } from '../../test-utils';
import { currentTimeZone, zonedDateParts } from '../../lib/datetime';
import ReportPage from './ReportPage';

const mocks = vi.hoisted(() => ({
  fetchReportData: vi.fn(),
  buildReportPdf: vi.fn(),
  downloadBlob: vi.fn(),
}));
vi.mock('./api', () => ({ fetchReportData: mocks.fetchReportData }));
vi.mock('./pdf', () => ({
  buildReportPdf: mocks.buildReportPdf,
  downloadBlob: mocks.downloadBlob,
}));

const routes = [{ path: '/report', element: <ReportPage /> }];
const today = zonedDateParts(new Date().toISOString(), currentTimeZone()).date;
const sixDaysAgo = (() => {
  const [y, m, d] = today.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d - 6)).toISOString().slice(0, 10);
})();

const emptyData = { glucose: [], insulin: [], meals: [] };
const someData = {
  glucose: [
    {
      id: 'g1',
      occurred_at: new Date().toISOString(),
      time_zone: 'UTC',
      value: 100,
      unit: 'mg/dL',
    },
  ],
  insulin: [],
  meals: [],
};

beforeEach(() => {
  Object.values(mocks).forEach((m) => m.mockReset());
  mocks.buildReportPdf.mockResolvedValue(new Blob(['x']));
});

describe('ReportPage', () => {
  it('defaults to the last 7 days with every type ticked', () => {
    renderRoutes(routes, '/report');
    expect(screen.getByLabelText('From')).toHaveValue(sixDaysAgo);
    expect(screen.getByLabelText('To')).toHaveValue(today);
    for (const name of ['Glucose', 'Insulin', 'Meals']) {
      expect(screen.getByRole('checkbox', { name })).toBeChecked();
    }
    expect(screen.getByRole('button', { name: 'Download PDF' })).toBeEnabled();
  });

  it('asks for at least one type', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, '/report');
    for (const name of ['Glucose', 'Insulin', 'Meals']) {
      await user.click(screen.getByRole('checkbox', { name }));
    }
    await user.click(screen.getByRole('button', { name: 'Download PDF' }));
    expect(await screen.findByText('Choose at least one type')).toBeInTheDocument();
    expect(mocks.fetchReportData).not.toHaveBeenCalled();
  });

  it('rejects a start date after the end date', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, '/report');
    await user.clear(screen.getByLabelText('From'));
    await user.type(screen.getByLabelText('From'), today);
    await user.clear(screen.getByLabelText('To'));
    await user.type(screen.getByLabelText('To'), sixDaysAgo);
    await user.click(screen.getByRole('button', { name: 'Download PDF' }));
    expect(
      await screen.findByText('The start date must be on or before the end date'),
    ).toBeInTheDocument();
    expect(mocks.fetchReportData).not.toHaveBeenCalled();
  });

  it('fetches the ticked types for the range, builds the PDF and downloads it', async () => {
    mocks.fetchReportData.mockResolvedValue(someData);
    const user = userEvent.setup();
    renderRoutes(routes, '/report');
    await user.click(screen.getByRole('checkbox', { name: 'Meals' }));
    await user.click(screen.getByRole('button', { name: 'Download PDF' }));

    await waitFor(() => expect(mocks.downloadBlob).toHaveBeenCalledTimes(1));
    const [range, types] = mocks.fetchReportData.mock.calls[0] as [
      { start: string; end: string },
      object,
    ];
    expect(types).toEqual({ glucose: true, insulin: true, meals: false });
    // Seven whole days.
    expect(new Date(range.end).getTime() - new Date(range.start).getTime()).toBeGreaterThanOrEqual(
      6 * 86_400_000,
    );
    expect(mocks.buildReportPdf).toHaveBeenCalledWith(
      someData,
      expect.objectContaining({ from: sixDaysAgo, to: today }),
    );
    expect(mocks.downloadBlob.mock.calls[0]?.[1]).toBe(
      `diabetes-report-${sixDaysAgo}-to-${today}.pdf`,
    );
  });

  it('shows a message and creates no file when nothing is recorded', async () => {
    mocks.fetchReportData.mockResolvedValue(emptyData);
    const user = userEvent.setup();
    renderRoutes(routes, '/report');
    await user.click(screen.getByRole('button', { name: 'Download PDF' }));
    expect(await screen.findByText('Nothing recorded in this period.')).toBeInTheDocument();
    expect(mocks.buildReportPdf).not.toHaveBeenCalled();
    expect(mocks.downloadBlob).not.toHaveBeenCalled();
  });

  it('shows a generic error toast when fetching fails', async () => {
    mocks.fetchReportData.mockRejectedValue(new Error('secret record contents'));
    const user = userEvent.setup();
    renderRoutes(routes, '/report');
    await user.click(screen.getByRole('button', { name: 'Download PDF' }));
    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
    expect(screen.queryByText(/secret/)).not.toBeInTheDocument();
    expect(mocks.downloadBlob).not.toHaveBeenCalled();
  });
});
