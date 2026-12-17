import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useQuery } from '@tanstack/react-query';
import { renderRoutes } from '../../test-utils';
import { RefreshButton } from './RefreshButton';

const mocks = vi.hoisted(() => ({ checkForUpdate: vi.fn(), fetchData: vi.fn() }));

vi.mock('../../pwa/appUpdateContext', async (importActual) => ({
  ...(await importActual<typeof import('../../pwa/appUpdateContext')>()),
  useAppUpdate: () => ({
    needRefresh: false,
    dismiss: vi.fn(),
    applyUpdate: vi.fn(),
    checkForUpdate: mocks.checkForUpdate,
  }),
}));

/** Stands in for the dashboard's data queries. */
function Screen() {
  useQuery({ queryKey: ['data'], queryFn: mocks.fetchData });
  return <RefreshButton />;
}

const routes = [{ path: '/', element: <Screen /> }];

beforeEach(() => {
  mocks.checkForUpdate.mockReset();
  mocks.fetchData.mockReset().mockResolvedValue('ok');
});

describe('RefreshButton', () => {
  it('reloads the data and confirms when the app is up to date', async () => {
    const user = userEvent.setup();
    mocks.checkForUpdate.mockResolvedValue('current');
    renderRoutes(routes, '/');
    await waitFor(() => expect(mocks.fetchData).toHaveBeenCalledTimes(1));
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByText('App is up to date')).toBeInTheDocument();
    expect(mocks.fetchData).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled();
  });

  it('stays busy while a new version is installed and the page reloads', async () => {
    const user = userEvent.setup();
    mocks.checkForUpdate.mockResolvedValue('updating');
    renderRoutes(routes, '/');
    await waitFor(() => expect(mocks.fetchData).toHaveBeenCalledTimes(1));
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeDisabled());
    expect(mocks.fetchData).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('App is up to date')).not.toBeInTheDocument();
  });

  it('still reloads the data when the update check fails', async () => {
    const user = userEvent.setup();
    mocks.checkForUpdate.mockRejectedValue(new Error('offline'));
    renderRoutes(routes, '/');
    await waitFor(() => expect(mocks.fetchData).toHaveBeenCalledTimes(1));
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(mocks.fetchData).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled();
    expect(screen.queryByText('App is up to date')).not.toBeInTheDocument();
  });
});
