import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '../components/ui/Toast';
import { AppUpdateProvider } from '../pwa/AppUpdateProvider';

export function Providers({ children }: { children: ReactNode }) {
  // networkMode 'always': offline requests fail fast and show the error state,
  // instead of pausing and leaving loading skeletons up indefinitely.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { networkMode: 'always' },
          mutations: { networkMode: 'always' },
        },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AppUpdateProvider>{children}</AppUpdateProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
