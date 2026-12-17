import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { combineDateTime, currentTimeZone } from '../../lib/datetime';
import { renderRoutes } from '../../test-utils';
import InsulinEditPage from './InsulinEditPage';
import InsulinListPage from './InsulinListPage';
import InsulinNewPage from './InsulinNewPage';
import { UNITS_MESSAGE } from './schema';

const mocks = vi.hoisted(() => ({
  listInsulin: vi.fn(),
  getInsulin: vi.fn(),
  createInsulin: vi.fn(),
  updateInsulin: vi.fn(),
  removeInsulin: vi.fn(),
}));

vi.mock('./api', () => ({
  listInsulin: mocks.listInsulin,
  getInsulin: mocks.getInsulin,
  createInsulin: mocks.createInsulin,
  updateInsulin: mocks.updateInsulin,
  removeInsulin: mocks.removeInsulin,
}));

const routes = [
  { path: '/insulin', element: <InsulinListPage /> },
  { path: '/insulin/new', element: <InsulinNewPage /> },
  { path: '/insulin/:id', element: <InsulinEditPage /> },
];

beforeEach(() => {
  Object.values(mocks).forEach((m) => m.mockReset());
  mocks.listInsulin.mockResolvedValue({ items: [], nextCursor: null });
});

function fillUnits(units: string) {
  fireEvent.change(screen.getByLabelText('Units'), { target: { value: units } });
}

function fillDateTime(date: string, time: string) {
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: date } });
  fireEvent.change(screen.getByLabelText('Time'), { target: { value: time } });
}

describe('InsulinNewPage', () => {
  it('shows an empty units field and requires it', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, '/insulin/new');
    expect(screen.getByLabelText('Units')).toHaveValue('');
    fillDateTime('2025-06-01', '08:15');
    await user.click(screen.getByRole('button', { name: 'Save injection' }));
    expect(await screen.findByText(UNITS_MESSAGE)).toBeInTheDocument();
    expect(mocks.createInsulin).not.toHaveBeenCalled();
  });

  it('rejects fractional units', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, '/insulin/new');
    fillUnits('2.5');
    fillDateTime('2025-06-01', '08:15');
    await user.click(screen.getByRole('button', { name: 'Save injection' }));
    expect(await screen.findByText(UNITS_MESSAGE)).toBeInTheDocument();
    expect(mocks.createInsulin).not.toHaveBeenCalled();
  });

  it('rejects the future', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, '/insulin/new');
    fillUnits('8');
    fillDateTime('2999-01-01', '08:00');
    await user.click(screen.getByRole('button', { name: 'Save injection' }));
    expect(await screen.findByText("Time can't be in the future")).toBeInTheDocument();
    expect(mocks.createInsulin).not.toHaveBeenCalled();
  });

  it('disables submit while saving', async () => {
    const user = userEvent.setup();
    mocks.createInsulin.mockReturnValue(new Promise(() => {}));
    renderRoutes(routes, '/insulin/new');
    fillUnits('8');
    fillDateTime('2025-06-01', '08:15');
    await user.click(screen.getByRole('button', { name: 'Save injection' }));
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
  });

  it('saves with occurred_at and the device time zone', async () => {
    const user = userEvent.setup();
    mocks.createInsulin.mockResolvedValue({});
    renderRoutes(routes, '/insulin/new');
    fillUnits('8');
    fillDateTime('2025-06-01', '08:15');
    await user.click(screen.getByRole('button', { name: 'Save injection' }));
    await waitFor(() => expect(mocks.createInsulin).toHaveBeenCalledTimes(1));
    const zone = currentTimeZone();
    expect(mocks.createInsulin).toHaveBeenCalledWith({
      occurred_at: combineDateTime('2025-06-01', '08:15', zone),
      time_zone: zone,
      units: 8,
    });
    expect(await screen.findByText('Injection saved')).toBeInTheDocument();
  });
});

describe('InsulinEditPage', () => {
  const record = {
    id: 'i1',
    occurred_at: '2025-03-10T05:30:00Z',
    time_zone: 'Asia/Tokyo',
    units: 6,
  };

  it("shows the record's zone and keeps it on save", async () => {
    const user = userEvent.setup();
    mocks.getInsulin.mockResolvedValue(record);
    mocks.updateInsulin.mockResolvedValue(record);
    renderRoutes(routes, '/insulin/i1');
    expect(await screen.findByLabelText('Time')).toHaveValue('14:30');
    expect(screen.getByLabelText('Units')).toHaveValue('6');
    await user.click(screen.getByRole('button', { name: 'Save injection' }));
    await waitFor(() => expect(mocks.updateInsulin).toHaveBeenCalledTimes(1));
    expect(mocks.updateInsulin).toHaveBeenCalledWith('i1', {
      occurred_at: '2025-03-10T05:30:00.000Z',
      time_zone: 'Asia/Tokyo',
      units: 6,
    });
    expect(await screen.findByText('Injection updated')).toBeInTheDocument();
  });

  it('asks for units when editing an injection logged without them', async () => {
    const user = userEvent.setup();
    mocks.getInsulin.mockResolvedValue({ ...record, units: null });
    mocks.updateInsulin.mockResolvedValue(record);
    renderRoutes(routes, '/insulin/i1');
    expect(await screen.findByLabelText('Units')).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Save injection' }));
    expect(await screen.findByText(UNITS_MESSAGE)).toBeInTheDocument();
    expect(mocks.updateInsulin).not.toHaveBeenCalled();
  });

  it('deletes after confirmation', async () => {
    const user = userEvent.setup();
    mocks.getInsulin.mockResolvedValue(record);
    mocks.removeInsulin.mockResolvedValue(undefined);
    renderRoutes(routes, '/insulin/i1');
    await user.click(await screen.findByRole('button', { name: 'Delete injection' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(mocks.removeInsulin).toHaveBeenCalledWith('i1'));
    expect(await screen.findByText('Injection deleted')).toBeInTheDocument();
  });

  it('shows a not-found state', async () => {
    mocks.getInsulin.mockResolvedValue(null);
    renderRoutes(routes, '/insulin/nope');
    expect(await screen.findByText('Injection not found.')).toBeInTheDocument();
  });
});

describe('InsulinListPage', () => {
  it('labels rows "Injection" and shows the empty state', async () => {
    renderRoutes(routes, '/insulin');
    expect(await screen.findByText('No injections yet.')).toBeInTheDocument();
  });

  it('lists injections with their units, linking to edit', async () => {
    mocks.listInsulin.mockResolvedValue({ items: [record()], nextCursor: null });
    renderRoutes(routes, '/insulin');
    const row = await screen.findByRole('link', { name: /8 units/ });
    expect(row).toHaveAttribute('href', '/insulin/i1');
  });

  it('labels an injection without units "Injection"', async () => {
    mocks.listInsulin.mockResolvedValue({
      items: [{ ...record(), units: null }],
      nextCursor: null,
    });
    renderRoutes(routes, '/insulin');
    expect(await screen.findByRole('link', { name: /Injection/ })).toBeInTheDocument();
  });
});

function record() {
  return { id: 'i1', occurred_at: '2025-03-10T05:30:00Z', time_zone: 'UTC', units: 8 };
}
