import { MESSAGES, isNetworkError, toUserMessage } from './errors';

describe('toUserMessage', () => {
  it('maps invalid credentials', () => {
    expect(toUserMessage({ name: 'AuthApiError', code: 'invalid_credentials', status: 400 })).toBe(
      'Email or password is incorrect',
    );
    expect(toUserMessage({ message: 'Invalid login credentials' })).toBe(
      MESSAGES.invalidCredentials,
    );
  });

  it('maps network failures', () => {
    expect(toUserMessage({ name: 'AuthRetryableFetchError', status: 0 })).toBe(MESSAGES.network);
    expect(toUserMessage(new TypeError('Failed to fetch'))).toBe(MESSAGES.network);
    expect(isNetworkError({ message: 'something else' })).toBe(false);
  });

  it('maps database errors', () => {
    expect(toUserMessage({ code: '23514', hint: 'occurred_at_future' })).toBe(MESSAGES.futureDate);
    expect(toUserMessage({ code: '23514', hint: 'occurred_at_too_old' })).toBe(MESSAGES.tooOld);
    expect(toUserMessage({ code: '23514', message: 'violates check constraint' })).toBe(
      MESSAGES.invalidValue,
    );
    expect(toUserMessage({ code: '22P02' })).toBe(MESSAGES.invalidValue);
    expect(toUserMessage({ code: '42501' })).toBe(MESSAGES.notAllowed);
  });

  it('falls back to a generic message and never echoes the payload', () => {
    const message = toUserMessage({ code: 'XX000', message: 'secret meal details' });
    expect(message).toBe(MESSAGES.unknown);
    expect(message).not.toContain('secret');
    expect(toUserMessage(undefined)).toBe(MESSAGES.unknown);
  });
});
