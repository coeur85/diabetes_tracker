import { useRegisterSW } from 'virtual:pwa-register/react';

/**
 * Offers a reload when a new app version is waiting. Never reloads on its own,
 * so a half-filled form is not lost. Nothing is shown for "offline ready".
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] in-data-[bottom-nav]:bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4"
    >
      {needRefresh ? (
        <div className="pointer-events-auto flex w-full max-w-lg items-center justify-between gap-3 rounded-xl bg-ink px-4 py-3 text-paper">
          <p className="text-[17px] font-medium">A new version is available.</p>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              className="min-h-11 rounded-lg px-3 text-[17px] font-medium"
            >
              Later
            </button>
            <button
              type="button"
              onClick={() => void updateServiceWorker(true)}
              className="min-h-11 rounded-lg bg-paper px-4 text-[17px] font-bold text-ink"
            >
              Reload
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
