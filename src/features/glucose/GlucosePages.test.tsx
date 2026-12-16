import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { combineDateTime, currentTimeZone } from '../../lib/datetime';
import { renderRoutes } from '../../test-utils';
import GlucoseEditPage from './GlucoseEditPage';
import GlucoseListPage from './GlucoseListPage';
import GlucoseNewPage from './GlucoseNewPage';

const mocks = vi.hoisted(() => ({
  listGlucose: vi.fn(),
  getGlucose: vi.fn(),
  createGlucose: vi.fn(),
  updateGlucose: vi.fn(),
  removeGlucose: vi.fn(),
  useSettings: vi.fn(),
}));

vi.mock('./api', () => ({
  listGlucose: mocks.listGlucose,
  getGlucose: mocks.getGlucose,
  createGlucose: mocks.createGlucose,
  updateGlucose: mocks.updateGlucose,
  removeGlucose: mocks.removeGlucose,
}));
vi.mock('../settings/useSettings', () => ({ useSettings: mocks.useSettings }));

const routes = [
  { path: '/glucose', element: <GlucoseListPage /> },
  { path: '/glucose/new', element: <GlucoseNewPage /> },
  { path: '/glucose/:id', element: <GlucoseEditPage /> },
  { path: '/', element: <p>Home</p> },
];

beforeEach(() => {
  Object.values(mocks).forEach((m) => m.mockReset());
  mocks.useSettings.mockReturnValue({ isPending: false, data: { glucose_unit: 'mg/dL' } });
  mocks.listGlucose.mockResolvedValue({ items: [], nextCursor: null });
});

function fillDateTime(date: string, time: string) {
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: date } });
  fireEvent.change(screen.getByLabelText('Time'), { target: { value: time } });
}

describe('GlucoseNewPage', () => {
  it('defaults the unit to the settings unit', async () => {
    mocks.useSettings.mockReturnValue({ isPending: false, data: { glucose_unit: 'mmol/L' } });
    renderRoutes(routes, '/glucose/new');
    expect(await screen.findByRole('radio', { name: 'mmol/L', checked: true })).toBeInTheDocument();
    expect(screen.getByLabelText('Glucose in mmol/L')).toBeInTheDocument();
    expect(screen.getByLabelText('Glucose in mmol/L')).toHaveAttribute('inputmode', 'decimal');
  });

  it('shows friendly validation messages and does not save', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, '/glucose/new');
    await user.type(await screen.findByLabelText('Glucose in mg/dL'), '9');
    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    expect(
      await screen.findByText('Enter a whole number between 10 and 1000 mg/dL'),
    ).toBeInTheDocument();

    // Changing the unit never converts the value, only the rule that applies.
    await user.click(screen.getByRole('radio', { name: 'mmol/L' }));
    expect(screen.getByLabelText('Glucose in mmol/L')).toHaveValue('9');
    await user.clear(screen.getByLabelText('Glucose in mmol/L'));
    await user.type(screen.getByLabelText('Glucose in mmol/L'), '0.4');
    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    expect(
      await screen.findByText('Enter a value between 0.5 and 55.5 mmol/L'),
    ).toBeInTheDocument();
    expect(mocks.createGlucose).not.toHaveBeenCalled();
  });

  it('rejects a time in the future', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, '/glucose/new');
    await user.type(await screen.findByLabelText('Glucose in mg/dL'), '120');
    fillDateTime('2999-01-01', '08:00');
    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    expect(await screen.findByText("Time can't be in the future")).toBeInTheDocument();
    expect(mocks.createGlucose).not.toHaveBeenCalled();
  });

  it('disables submit while saving', async () => {
    const user = userEvent.setup();
    mocks.createGlucose.mockReturnValue(new Promise(() => {}));
    renderRoutes(routes, '/glucose/new');
    await user.type(await screen.findByLabelText('Glucose in mg/dL'), '120');
    fillDateTime('2025-06-01', '08:15');
    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    const saving = await screen.findByRole('button', { name: 'Saving…' });
    expect(saving).toBeDisabled();
  });

  it('saves with occurred_at and the device time zone, toasts, and returns to the list', async () => {
    const user = userEvent.setup();
    mocks.createGlucose.mockResolvedValue({});
    renderRoutes(routes, '/glucose/new');
    await user.click(await screen.findByRole('radio', { name: 'mmol/L' }));
    await user.type(screen.getByLabelText('Glucose in mmol/L'), '7,8');
    fillDateTime('2025-06-01', '08:15');
    await user.click(screen.getByRole('button', { name: 'Save reading' }));

    await waitFor(() => expect(mocks.createGlucose).toHaveBeenCalledTimes(1));
    const zone = currentTimeZone();
    expect(mocks.createGlucose).toHaveBeenCalledWith({
      occurred_at: combineDateTime('2025-06-01', '08:15', zone),
      time_zone: zone,
      value: 7.8,
      unit: 'mmol/L',
    });
    expect(await screen.findByText('Reading saved')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Glucose' })).toBeInTheDocument();
  });

  it('shows a mapped server error and re-enables the button', async () => {
    const user = userEvent.setup();
    mocks.createGlucose.mockRejectedValue({ code: '23514', hint: 'occurred_at_future' });
    renderRoutes(routes, '/glucose/new');
    await user.type(await screen.findByLabelText('Glucose in mg/dL'), '120');
    fillDateTime('2025-06-01', '08:15');
    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The date and time cannot be in the future.',
    );
    expect(screen.getByRole('button', { name: 'Save reading' })).toBeEnabled();
  });

  it('returns to ?from= after saving', async () => {
    const user = userEvent.setup();
    mocks.createGlucose.mockResolvedValue({});
    renderRoutes(routes, '/glucose/new?from=/');
    await user.type(await screen.findByLabelText('Glucose in mg/dL'), '120');
    fillDateTime('2025-06-01', '08:15');
    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    expect(await screen.findByText('Home')).toBeInTheDocument();
  });
});

describe('GlucoseEditPage', () => {
  const record = {
    id: 'r1',
    occurred_at: '2025-03-10T05:30:00Z',
    time_zone: 'Asia/Tokyo',
    value: 7.8,
    unit: 'mmol/L',
  };

  it("shows the time in the record's zone and keeps that zone and unit on save", async () => {
    const user = userEvent.setup();
    mocks.getGlucose.mockResolvedValue(record);
    mocks.updateGlucose.mockResolvedValue(record);
    renderRoutes(routes, '/glucose/r1');

    expect(await screen.findByLabelText('Date')).toHaveValue('2025-03-10');
    expect(screen.getByLabelText('Time')).toHaveValue('14:30');
    expect(screen.getByRole('radio', { name: 'mmol/L', checked: true })).toBeInTheDocument();
    expect(screen.getByLabelText('Glucose in mmol/L')).toHaveValue('7.8');

    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    await waitFor(() => expect(mocks.updateGlucose).toHaveBeenCalledTimes(1));
    expect(mocks.updateGlucose).toHaveBeenCalledWith('r1', {
      occurred_at: '2025-03-10T05:30:00.000Z',
      time_zone: 'Asia/Tokyo',
      value: 7.8,
      unit: 'mmol/L',
    });
    expect(await screen.findByText('Reading updated')).toBeInTheDocument();
  });

  it('asks before deleting, then deletes', async () => {
    const user = userEvent.setup();
    mocks.getGlucose.mockResolvedValue(record);
    mocks.removeGlucose.mockResolvedValue(undefined);
    renderRoutes(routes, '/glucose/r1');

    await user.click(await screen.findByRole('button', { name: 'Delete reading' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete this reading?' });
    expect(dialog).toHaveAccessibleDescription("This can't be undone.");
    expect(mocks.removeGlucose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(mocks.removeGlucose).toHaveBeenCalledWith('r1'));
    expect(await screen.findByText('Reading deleted')).toBeInTheDocument();
  });

  it('shows a not-found state', async () => {
    mocks.getGlucose.mockResolvedValue(null);
    renderRoutes(routes, '/glucose/missing');
    expect(await screen.findByText('Reading not found.')).toBeInTheDocument();
  });

  it('shows an error state with Try again', async () => {
    const user = userEvent.setup();
    mocks.getGlucose.mockRejectedValueOnce(new Error('boom')).mockResolvedValue(record);
    renderRoutes(routes, '/glucose/r1');
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByLabelText('Date')).toBeInTheDocument();
  });
});

describe('GlucoseListPage', () => {
  it('shows each value with its own unit and the time in its own zone', async () => {
    mocks.listGlucose.mockResolvedValue({
      items: [
        {
          id: 'a',
          occurred_at: '2025-03-10T05:30:00Z',
          time_zone: 'Asia/Tokyo',
          value: 142,
          unit: 'mg/dL',
        },
        {
          id: 'b',
          occurred_at: '2025-03-10T04:00:00Z',
          time_zone: 'UTC',
          value: 7.8,
          unit: 'mmol/L',
        },
      ],
      nextCursor: null,
    });
    renderRoutes(routes, '/glucose');
    expect(await screen.findByText('142 mg/dL')).toBeInTheDocument();
    expect(screen.getByText('7.8 mmol/L')).toBeInTheDocument();
    const rows = screen.getAllByRole('link', { name: /mg\/dL|mmol\/L/ });
    expect(rows[0]).toHaveAttribute('href', '/glucose/a');
    expect(screen.queryByRole('button', { name: 'Show earlier' })).not.toBeInTheDocument();
  });

  it('shows the empty state with an add button', async () => {
    renderRoutes(routes, '/glucose');
    expect(await screen.findByText('No readings yet.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add reading' })).toHaveAttribute(
      'href',
      '/glucose/new',
    );
  });

  it('loads the next page with the cursor', async () => {
    const user = userEvent.setup();
    const cursor = { occurred_at: '2025-03-10T05:30:00Z', id: 'a' };
    mocks.listGlucose
      .mockResolvedValueOnce({
        items: [
          { id: 'a', occurred_at: cursor.occurred_at, time_zone: 'UTC', value: 100, unit: 'mg/dL' },
        ],
        nextCursor: cursor,
      })
      .mockResolvedValueOnce({
        items: [
          {
            id: 'z',
            occurred_at: '2025-03-09T05:30:00Z',
            time_zone: 'UTC',
            value: 90,
            unit: 'mg/dL',
          },
        ],
        nextCursor: null,
      });
    renderRoutes(routes, '/glucose');
    await user.click(await screen.findByRole('button', { name: 'Show earlier' }));
    expect(await screen.findByText('90 mg/dL')).toBeInTheDocument();
    expect(mocks.listGlucose).toHaveBeenLastCalledWith(cursor);
    expect(screen.queryByRole('button', { name: 'Show earlier' })).not.toBeInTheDocument();
  });

  it('shows an error state with Try again', async () => {
    const user = userEvent.setup();
    mocks.listGlucose.mockRejectedValueOnce(new Error('boom'));
    renderRoutes(routes, '/glucose');
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No readings yet.')).toBeInTheDocument();
  });
});
