import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { AppUpdateContext, type AppUpdateApi, type UpdateCheckResult } from './appUpdateContext';

/**
 * Owns the service worker registration. Browsers only look for a new version when the app is
 * opened fresh, and an installed iOS app usually resumes instead, so this also checks each time
 * the app comes back to the foreground; a version found that way shows the update banner.
 */
export function AppUpdateProvider({ children }: { children: ReactNode }) {
  const registration = useRef<ServiceWorkerRegistration | undefined>(undefined);
  // Set when the user asked to update and the new version is still installing.
  const applyWhenReady = useRef(false);
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, r) {
      registration.current = r;
    },
  });

  const applyUpdate = useCallback(() => {
    // The plugin reloads only for versions it announced itself, so reload here once the new
    // version takes control. A second reload() from the plugin in the same tick is harmless.
    navigator.serviceWorker?.addEventListener('controllerchange', () => window.location.reload(), {
      once: true,
    });
    void updateServiceWorker(true);
  }, [updateServiceWorker]);

  useEffect(() => {
    if (needRefresh && applyWhenReady.current) {
      applyWhenReady.current = false;
      applyUpdate();
    }
  }, [needRefresh, applyUpdate]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      // A failed background check (e.g. offline) is not worth telling anyone about.
      registration.current?.update().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  const checkForUpdate = useCallback(async (): Promise<UpdateCheckResult> => {
    const r = registration.current;
    if (!r) return 'current';
    if (!r.waiting && !r.installing) await r.update();
    if (r.waiting) {
      applyUpdate();
      return 'updating';
    }
    if (r.installing) {
      applyWhenReady.current = true;
      return 'updating';
    }
    return 'current';
  }, [applyUpdate]);

  const api = useMemo<AppUpdateApi>(
    () => ({ needRefresh, dismiss: () => setNeedRefresh(false), applyUpdate, checkForUpdate }),
    [needRefresh, setNeedRefresh, applyUpdate, checkForUpdate],
  );
  return <AppUpdateContext.Provider value={api}>{children}</AppUpdateContext.Provider>;
}
