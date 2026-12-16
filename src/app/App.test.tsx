import { render, screen } from '@testing-library/react';
import App from './App';
import { Providers } from './providers';

describe('App', () => {
  it('renders the placeholder heading', () => {
    render(
      <Providers>
        <App />
      </Providers>,
    );
    expect(screen.getByRole('heading', { name: 'Diabetes Tracker' })).toBeInTheDocument();
  });
});
