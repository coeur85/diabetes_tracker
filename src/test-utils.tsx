import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryRouter, type RouteObject } from 'react-router';
import { ToastProvider } from './components/ui/Toast';
import { AppUpdateProvider } from './pwa/AppUpdateProvider';

/** Renders routes with the query client, toast and app-update providers the app uses. */
export function renderRoutes(routes: RouteObject[], entry: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [entry] });
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AppUpdateProvider>
          <RouterProvider router={router} />
        </AppUpdateProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}
