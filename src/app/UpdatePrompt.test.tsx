import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RegisterSWOptions } from 'vite-plugin-pwa/types';
import { AppUpdateProvider } from '../pwa/AppUpdateProvider';
import { useAppUpdate, type UpdateCheckResult } from '../pwa/appUpdateContext';
import { UpdatePrompt } from './UpdatePrompt';

const hook = vi.hoisted(() => ({ useRegisterSW: vi.fn() }));
vi.mock('virtual:pwa-register/react', () => hook);

let options: RegisterSWOptions | undefined;

function mockSW(needRefresh: boolean) {
  const setNeedRefresh = vi.fn();
  const updateServiceWorker = vi.fn().mockResolvedValue(undefined);
  hook.useRegisterSW.mockImplementation((opts?: RegisterSWOptions) => {
    options = opts;
    return {
      needRefresh: [needRefresh, setNeedRefresh],
      offlineReady: [false, vi.fn()],
      updateServiceWorker,
    };
  });
  return { setNeedRefresh, updateServiceWorker };
}

/** A fake registration whose update() finds `found` ('none', 'installing' or 'waiting'). */
function fakeRegistration(found: 'none' | 'installing' | 'waiting') {
  const r = {
    installing: null as object | null,
    waiting: null as object | null,
    update: vi.fn(() => {
      if (found !== 'none') r[found] = {};
      return Promise.resolve();
    }),
  };
  act(() => options?.onRegisteredSW?.('/sw.js', r as unknown as ServiceWorkerRegistration));
  return r;
}

function renderWithProvider() {
  return render(
    <AppUpdateProvider>
      <UpdatePrompt />
    </AppUpdateProvider>,
  );
}

function renderApi() {
  return renderHook(() => useAppUpdate(), { wrapper: AppUpdateProvider });
}

beforeEach(() => {
  options = undefined;
  hook.useRegisterSW.mockReset();
});

describe('UpdatePrompt', () => {
  it('shows nothing when no update is waiting', () => {
    mockSW(false);
    renderWithProvider();
    expect(screen.queryByText('A new version is available.')).not.toBeInTheDocument();
  });

  it('reloads only when Reload is pressed', async () => {
    const { updateServiceWorker } = mockSW(true);
    renderWithProvider();
    expect(screen.getByRole('status')).toHaveTextContent('A new version is available.');
    expect(updateServiceWorker).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('Later dismisses the prompt without reloading', async () => {
    const { setNeedRefresh, updateServiceWorker } = mockSW(true);
    renderWithProvider();
    await userEvent.click(screen.getByRole('button', { name: 'Later' }));
    expect(setNeedRefresh).toHaveBeenCalledWith(false);
    expect(updateServiceWorker).not.toHaveBeenCalled();
  });
});

describe('AppUpdateProvider', () => {
  async function check(api: ReturnType<typeof useAppUpdate>): Promise<UpdateCheckResult> {
    let outcome: UpdateCheckResult = 'current';
    await act(async () => {
      outcome = await api.checkForUpdate();
    });
    return outcome;
  }

  it('reports up to date before the service worker registers', async () => {
    mockSW(false);
    const { result } = renderApi();
    expect(await check(result.current)).toBe('current');
  });

  it('reports up to date when the server has no new version', async () => {
    const { updateServiceWorker } = mockSW(false);
    const { result } = renderApi();
    const r = fakeRegistration('none');
    expect(await check(result.current)).toBe('current');
    expect(r.update).toHaveBeenCalledTimes(1);
    expect(updateServiceWorker).not.toHaveBeenCalled();
  });

  it('applies a version that is already waiting at once', async () => {
    const { updateServiceWorker } = mockSW(false);
    const { result } = renderApi();
    fakeRegistration('waiting');
    expect(await check(result.current)).toBe('updating');
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('applies a version still installing as soon as it is ready', async () => {
    const sw = mockSW(false);
    const { result, rerender } = renderApi();
    fakeRegistration('installing');
    expect(await check(result.current)).toBe('updating');
    expect(sw.updateServiceWorker).not.toHaveBeenCalled();
    // The plugin flips needRefresh once the new version has installed.
    const { updateServiceWorker } = mockSW(true);
    rerender();
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('propagates a failed check (e.g. offline)', async () => {
    mockSW(false);
    const { result } = renderApi();
    const r = fakeRegistration('none');
    r.update.mockRejectedValueOnce(new Error('offline'));
    await expect(act(() => result.current.checkForUpdate())).rejects.toThrow('offline');
  });

  it('checks for a new version when the app returns to the foreground', () => {
    mockSW(false);
    renderApi();
    const r = fakeRegistration('none');
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    visibility.mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(r.update).not.toHaveBeenCalled();
    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(r.update).toHaveBeenCalledTimes(1);
    visibility.mockRestore();
  });
});
