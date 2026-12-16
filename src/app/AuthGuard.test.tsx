import { render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { AuthGuard } from './AuthGuard';

const sessionState = vi.hoisted(() => ({
  value: { session: null as unknown, loading: false },
}));

vi.mock('../features/auth/useSession', () => ({
  useSession: () => sessionState.value,
}));

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <p>Login screen</p> },
      { element: <AuthGuard />, children: [{ path: 'private', element: <p>Private page</p> }] },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe('AuthGuard', () => {
  it('shows a loading state while the session resolves', () => {
    sessionState.value = { session: null, loading: true };
    renderAt('/private');
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    expect(screen.queryByText('Login screen')).not.toBeInTheDocument();
  });

  it('redirects to /login, remembering the requested route', async () => {
    sessionState.value = { session: null, loading: false };
    const router = renderAt('/private');
    expect(await screen.findByText('Login screen')).toBeInTheDocument();
    expect(router.state.location.state).toEqual({ from: '/private' });
  });

  it('renders the page when logged in', async () => {
    sessionState.value = { session: { user: { id: 'u1' } }, loading: false };
    renderAt('/private');
    expect(await screen.findByText('Private page')).toBeInTheDocument();
  });
});
