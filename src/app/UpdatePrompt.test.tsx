import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UpdatePrompt } from './UpdatePrompt';

const hook = vi.hoisted(() => ({ useRegisterSW: vi.fn() }));
vi.mock('virtual:pwa-register/react', () => hook);

function mockSW(needRefresh: boolean) {
  const setNeedRefresh = vi.fn();
  const updateServiceWorker = vi.fn().mockResolvedValue(undefined);
  hook.useRegisterSW.mockReturnValue({
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [false, vi.fn()],
    updateServiceWorker,
  });
  return { setNeedRefresh, updateServiceWorker };
}

describe('UpdatePrompt', () => {
  it('shows nothing when no update is waiting', () => {
    mockSW(false);
    render(<UpdatePrompt />);
    expect(screen.queryByText('A new version is available.')).not.toBeInTheDocument();
  });

  it('reloads only when Reload is pressed', async () => {
    const { updateServiceWorker } = mockSW(true);
    render(<UpdatePrompt />);
    expect(screen.getByRole('status')).toHaveTextContent('A new version is available.');
    expect(updateServiceWorker).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('Later dismisses the prompt without reloading', async () => {
    const { setNeedRefresh, updateServiceWorker } = mockSW(true);
    render(<UpdatePrompt />);
    await userEvent.click(screen.getByRole('button', { name: 'Later' }));
    expect(setNeedRefresh).toHaveBeenCalledWith(false);
    expect(updateServiceWorker).not.toHaveBeenCalled();
  });
});
