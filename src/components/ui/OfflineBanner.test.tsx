import { act, render, screen } from '@testing-library/react';
import { useOnlineStatus } from '../../lib/useOnlineStatus';
import { Button } from './Button';
import { OfflineBanner } from './OfflineBanner';
import { OfflineHint } from './OfflineHint';

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { value, configurable: true });
  act(() => {
    window.dispatchEvent(new Event(value ? 'online' : 'offline'));
  });
}

function SubmitDemo() {
  const online = useOnlineStatus();
  return (
    <>
      <Button disabled={!online}>Save reading</Button>
      <OfflineHint />
    </>
  );
}

afterEach(() => setOnline(true));

describe('offline handling', () => {
  it('shows the banner only while offline', () => {
    render(<OfflineBanner />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    setOnline(false);
    expect(screen.getByRole('status')).toHaveTextContent(
      "You're offline. New entries can't be saved until you reconnect.",
    );
    setOnline(true);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('disables a submit button and explains why while offline', () => {
    render(<SubmitDemo />);
    const button = screen.getByRole('button', { name: 'Save reading' });
    expect(button).toBeEnabled();
    expect(screen.queryByText(/Reconnect to save/)).not.toBeInTheDocument();
    setOnline(false);
    expect(button).toBeDisabled();
    expect(screen.getByText("You're offline. Reconnect to save changes.")).toBeInTheDocument();
    setOnline(true);
    expect(button).toBeEnabled();
  });
});
