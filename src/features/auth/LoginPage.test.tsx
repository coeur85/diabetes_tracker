import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import LoginPage from './LoginPage';

const signInWithPassword = vi.hoisted(() => vi.fn());

vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({ auth: { signInWithPassword } }),
}));
vi.mock('./useSession', () => ({
  useSession: () => ({ session: null, loading: false }),
}));

function renderLogin() {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <LoginPage /> },
      { path: '/settings', element: <p>Settings page</p> },
      { path: '/', element: <p>Home page</p> },
    ],
    { initialEntries: [{ pathname: '/login', state: { from: '/settings' } }] },
  );
  render(<RouterProvider router={router} />);
}

beforeEach(() => signInWithPassword.mockReset());

describe('LoginPage', () => {
  it('validates required fields without calling Supabase', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Enter your email')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it('rejects a malformed email', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.type(screen.getByLabelText('Password'), 'x');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
      'Enter a valid email address',
    );
  });

  it('shows a generic message for invalid credentials', async () => {
    signInWithPassword.mockResolvedValue({
      data: {},
      error: { name: 'AuthApiError', code: 'invalid_credentials', status: 400 },
    });
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByLabelText('Email'), 'me@example.test');
    await user.type(screen.getByLabelText('Password'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect');
  });

  it('shows a separate message for network errors', async () => {
    signInWithPassword.mockResolvedValue({
      data: {},
      error: { name: 'AuthRetryableFetchError', status: 0 },
    });
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByLabelText('Email'), 'me@example.test');
    await user.type(screen.getByLabelText('Password'), 'whatever');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server');
  });

  it('shows a loading state, then returns to the requested route', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    signInWithPassword.mockReturnValue(new Promise((r) => (resolve = r)));
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByLabelText('Email'), 'me@example.test');
    await user.type(screen.getByLabelText('Password'), 'correct-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('button', { name: 'Logging in…' })).toBeDisabled();

    resolve({ data: {}, error: null });
    await waitFor(() => expect(screen.getByText('Settings page')).toBeInTheDocument());
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: 'me@example.test',
      password: 'correct-password',
    });
  });

  it('has no sign-up link', () => {
    renderLogin();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
