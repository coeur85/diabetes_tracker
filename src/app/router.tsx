import { createBrowserRouter, type RouteObject } from 'react-router';
import { AuthGuard } from './AuthGuard';
import { Layout } from './Layout';
import LoginPage from '../features/auth/LoginPage';
import DashboardPage from '../features/dashboard/DashboardPage';
import GlucoseEditPage from '../features/glucose/GlucoseEditPage';
import GlucoseListPage from '../features/glucose/GlucoseListPage';
import GlucoseNewPage from '../features/glucose/GlucoseNewPage';
import InsulinEditPage from '../features/insulin/InsulinEditPage';
import InsulinListPage from '../features/insulin/InsulinListPage';
import InsulinNewPage from '../features/insulin/InsulinNewPage';
import MealEditPage from '../features/meals/MealEditPage';
import MealListPage from '../features/meals/MealListPage';
import MealNewPage from '../features/meals/MealNewPage';
import ReportPage from '../features/report/ReportPage';
import SettingsPage from '../features/settings/SettingsPage';

export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  {
    element: <AuthGuard />,
    children: [
      {
        element: <Layout />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'glucose', element: <GlucoseListPage /> },
          { path: 'glucose/new', element: <GlucoseNewPage /> },
          { path: 'glucose/:id', element: <GlucoseEditPage /> },
          { path: 'insulin', element: <InsulinListPage /> },
          { path: 'insulin/new', element: <InsulinNewPage /> },
          { path: 'insulin/:id', element: <InsulinEditPage /> },
          { path: 'meals', element: <MealListPage /> },
          { path: 'meals/new', element: <MealNewPage /> },
          { path: 'meals/:id', element: <MealEditPage /> },
          { path: 'report', element: <ReportPage /> },
          { path: 'settings', element: <SettingsPage /> },
        ],
      },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
