import { screen } from '@testing-library/react';
import { renderRoutes } from '../test-utils';
import { Layout } from './Layout';

const routes = [
  {
    element: <Layout />,
    children: [
      { index: true, element: <h1>Dashboard</h1> },
      { path: 'glucose', element: <h1>Glucose list</h1> },
      { path: 'glucose/new', element: <h1>New glucose</h1> },
      { path: 'meals/:id', element: <h1>Edit meal</h1> },
      { path: 'settings', element: <h1>Settings</h1> },
    ],
  },
];

describe('Layout', () => {
  it('shows the four tabs in a Main nav and marks the active one', () => {
    renderRoutes(routes, '/glucose');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    ['Today', 'Glucose', 'Insulin', 'Meals'].forEach((n) => expect(nav).toHaveTextContent(n));
    expect(screen.getByRole('link', { name: 'Glucose' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Today' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('main')).toBeInTheDocument();
  });

  it('marks Today only on the root route', () => {
    renderRoutes(routes, '/');
    expect(screen.getByRole('link', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
  });

  it('hides the nav on add routes', () => {
    renderRoutes(routes, '/glucose/new');
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument();
    expect(document.documentElement).not.toHaveAttribute('data-bottom-nav');
  });

  it('hides the nav on edit routes', () => {
    renderRoutes(routes, '/meals/abc');
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument();
  });

  it('keeps the nav on settings, with no active tab', () => {
    renderRoutes(routes, '/settings');
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('data-bottom-nav');
    expect(screen.queryByRole('link', { current: 'page' })).not.toBeInTheDocument();
  });
});
