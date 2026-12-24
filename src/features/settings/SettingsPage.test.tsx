import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { SELECTION_KEY } from '../dashboard/usePeriodSelection';
import SettingsPage from './SettingsPage';

const mocks = vi.hoisted(() => ({
  signOut: vi.fn(),
  maybeSingle: vi.fn(),
  upsert: vi.fn(),
}));

vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({
    auth: { signOut: mocks.signOut },
    from: () => ({
      select: () => ({ maybeSingle: mocks.maybeSingle }),
      upsert: (values: unknown) => ({
        select: () => ({ single: () => mocks.upsert(values) }),
      }),
    }),
  }),
}));

function row(unit: 'mg/dL' | 'mmol/L') {
  return { user_id: 'u1', glucose_unit: unit, created_at: 'x', updated_at: 'x' };
}

function renderSettings() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const clear = vi.spyOn(queryClient, 'clear');
  const router = createMemoryRouter(
    [
      { path: '/settings', element: <SettingsPage /> },
      { path: '/login', element: <p>Login screen</p> },
      { path: '/', element: <p>Home</p> },
    ],
    { initialEntries: ['/settings'] },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { clear, queryClient };
}

beforeEach(() => {
  Object.values(mocks).forEach((m) => m.mockReset());
});

describe('SettingsPage', () => {
  it('shows the explanatory text and the current unit', async () => {
    mocks.maybeSingle.mockResolvedValue({ data: row('mg/dL'), error: null });
    renderSettings();
    expect(await screen.findByRole('radio', { name: 'mg/dL', checked: true })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Used for new readings. Existing readings keep the unit they were recorded in.',
      ),
    ).toBeInTheDocument();
  });

  it('creates default settings when no row exists', async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
    mocks.upsert.mockResolvedValue({ data: row('mg/dL'), error: null });
    renderSettings();
    expect(await screen.findByRole('radio', { name: 'mg/dL', checked: true })).toBeInTheDocument();
    expect(mocks.upsert).toHaveBeenCalledWith({ glucose_unit: 'mg/dL' });
  });

  it('changes the unit', async () => {
    mocks.maybeSingle.mockResolvedValue({ data: row('mg/dL'), error: null });
    mocks.upsert.mockResolvedValue({ data: row('mmol/L'), error: null });
    const user = userEvent.setup();
    renderSettings();
    await user.click(await screen.findByRole('radio', { name: 'mmol/L' }));
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'mmol/L', checked: true })).toBeInTheDocument(),
    );
    expect(mocks.upsert).toHaveBeenCalledWith({ glucose_unit: 'mmol/L' });
  });

  it('logs out, clears the query cache and the dashboard period, and goes to /login', async () => {
    sessionStorage.setItem(SELECTION_KEY, JSON.stringify({ option: '1w', edited: null }));
    mocks.maybeSingle.mockResolvedValue({ data: row('mg/dL'), error: null });
    mocks.signOut.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    const { clear } = renderSettings();
    await user.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(await screen.findByText('Login screen')).toBeInTheDocument();
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(clear).toHaveBeenCalled();
    expect(sessionStorage.getItem(SELECTION_KEY)).toBeNull();
    expect(mocks.signOut.mock.invocationCallOrder[0]).toBeLessThan(
      clear.mock.invocationCallOrder[0] as number,
    );
  });

  it('lets a dashboard period save finish before signing out', async () => {
    mocks.maybeSingle.mockResolvedValue({ data: row('mg/dL'), error: null });
    mocks.signOut.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    const { queryClient } = renderSettings();
    let finish!: () => void;
    const save = queryClient
      .getMutationCache()
      .build(queryClient, {
        mutationKey: ['save-dashboard-period'],
        mutationFn: () => new Promise<void>((resolve) => (finish = resolve)),
      })
      .execute(undefined);
    await user.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(mocks.signOut).not.toHaveBeenCalled();
    finish();
    await save;
    expect(await screen.findByText('Login screen')).toBeInTheDocument();
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
  });
});
