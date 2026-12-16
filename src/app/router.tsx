import { createBrowserRouter, type RouteObject } from 'react-router';
import { AuthGuard } from './AuthGuard';
import LoginPage from '../features/auth/LoginPage';
import DashboardPage from '../features/dashboard/DashboardPage';
import SettingsPage from '../features/settings/SettingsPage';

export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  {
    // Guarded layout. The bottom nav arrives in Phase 5.
    element: <AuthGuard />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'settings', element: <SettingsPage /> },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
