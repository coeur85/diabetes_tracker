import { render, screen } from '@testing-library/react';
import App from './App';
import { Providers } from './providers';

vi.mock('../features/auth/useSession', () => ({
  useSession: () => ({ session: null, loading: false }),
}));

describe('App', () => {
  it('sends a logged-out visitor to the login page', async () => {
    render(
      <Providers>
        <App />
      </Providers>,
    );
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });
});
