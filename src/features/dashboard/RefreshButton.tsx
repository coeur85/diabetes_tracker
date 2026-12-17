import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshIcon } from '../../components/ui/Icons';
import { useToast } from '../../components/ui/useToast';
import { useAppUpdate } from '../../pwa/appUpdateContext';

/**
 * Installed apps have no pull-to-refresh, so this stands in for it: installs a new app version
 * straight away if there is one (only shown on the dashboard, where no form can be lost),
 * otherwise reloads the data on screen.
 */
export function RefreshButton() {
  const { checkForUpdate } = useAppUpdate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setBusy(true);
    let checked = false;
    try {
      // On 'updating' the page reloads into the new version, so stay busy.
      if ((await checkForUpdate()) === 'updating') return;
      checked = true;
    } catch {
      // Could not reach the server (e.g. offline); the data below then shows its own error state.
    }
    await queryClient.refetchQueries({ type: 'active' });
    setBusy(false);
    if (checked) toast.show('App is up to date');
  }

  return (
    <button
      type="button"
      aria-label="Refresh"
      aria-busy={busy || undefined}
      disabled={busy}
      onClick={() => void refresh()}
      className="inline-flex size-12 items-center justify-center rounded-xl disabled:text-ink-muted"
    >
      <RefreshIcon className={`size-6 ${busy ? 'motion-safe:animate-spin' : ''}`} />
    </button>
  );
}
