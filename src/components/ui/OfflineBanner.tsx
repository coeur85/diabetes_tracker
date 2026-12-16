import { useOnlineStatus } from '../../lib/useOnlineStatus';

/** Shown at the top of the app while offline. The status region stays mounted so the change is announced. */
export function OfflineBanner() {
  const online = useOnlineStatus();
  return (
    <div role="status" className="sticky top-0 z-40">
      {online ? null : (
        <p className="bg-ink px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] text-center text-[15px] font-medium text-paper">
          You&apos;re offline. New entries can&apos;t be saved until you reconnect.
        </p>
      )}
    </div>
  );
}
