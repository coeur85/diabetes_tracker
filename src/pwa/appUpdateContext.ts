import { createContext, useContext } from 'react';

/** `updating`: a new version was found and the page is about to reload into it. */
export type UpdateCheckResult = 'updating' | 'current';

export interface AppUpdateApi {
  /** A new version is installed and waiting; the banner offers to reload into it. */
  needRefresh: boolean;
  /** Hides the banner; the waiting version is applied on the next launch or check. */
  dismiss: () => void;
  /** Activates the waiting version and reloads the page. */
  applyUpdate: () => void;
  /**
   * Asks the server for a new version and, if there is one, installs it and reloads straight away.
   * Rejects when the check fails (e.g. offline).
   */
  checkForUpdate: () => Promise<UpdateCheckResult>;
}

export const AppUpdateContext = createContext<AppUpdateApi | null>(null);

export function useAppUpdate(): AppUpdateApi {
  const api = useContext(AppUpdateContext);
  if (!api) throw new Error('useAppUpdate must be used inside <AppUpdateProvider>');
  return api;
}
