import { useOnlineStatus } from '../../lib/useOnlineStatus';

/** Helper text under a disabled save or delete button while offline. */
export function OfflineHint() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <p className="text-[15px] text-ink-muted">You&apos;re offline. Reconnect to save changes.</p>
  );
}
