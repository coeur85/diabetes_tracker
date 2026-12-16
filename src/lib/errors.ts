/**
 * Maps Supabase / Postgres / network errors to short, user-safe messages.
 * Never logs or returns error payloads (they may contain medical data).
 */

export const MESSAGES = {
  invalidCredentials: 'Email or password is incorrect',
  network: 'Could not reach the server. Check your connection and try again.',
  futureDate: 'The date and time cannot be in the future.',
  tooOld: 'The date and time are too far in the past.',
  invalidValue: 'One of the values is not allowed. Check the form and try again.',
  notAllowed: 'You are not allowed to do that. Try logging in again.',
  sessionExpired: 'Your session has expired. Log in again.',
  unknown: 'Something went wrong. Please try again.',
} as const;

interface ErrorLike {
  name?: unknown;
  code?: unknown;
  status?: unknown;
  message?: unknown;
  hint?: unknown;
}

function asErrorLike(error: unknown): ErrorLike {
  return typeof error === 'object' && error !== null ? (error as ErrorLike) : {};
}

/** True when the request never got an answer from the server. */
export function isNetworkError(error: unknown): boolean {
  const e = asErrorLike(error);
  if (e.name === 'AuthRetryableFetchError') return true;
  if (error instanceof TypeError) return true; // fetch() failure
  const message = typeof e.message === 'string' ? e.message : '';
  return /failed to fetch|network ?error|load failed/i.test(message);
}

/** True for a wrong email or password from Supabase Auth. */
export function isInvalidCredentials(error: unknown): boolean {
  const e = asErrorLike(error);
  if (e.code === 'invalid_credentials') return true;
  const message = typeof e.message === 'string' ? e.message : '';
  return /invalid login credentials/i.test(message);
}

/** Converts any thrown or returned error into a message safe to show the user. */
export function toUserMessage(error: unknown): string {
  if (isInvalidCredentials(error)) return MESSAGES.invalidCredentials;
  if (isNetworkError(error)) return MESSAGES.network;

  const e = asErrorLike(error);
  if (e.code === 'check_violation' || e.code === '23514') {
    if (e.hint === 'occurred_at_future') return MESSAGES.futureDate;
    if (e.hint === 'occurred_at_too_old') return MESSAGES.tooOld;
    return MESSAGES.invalidValue;
  }
  if (
    e.code === '22P02' || // invalid enum / text representation
    e.code === '22003' || // numeric out of range
    e.code === '23502' // not null
  ) {
    return MESSAGES.invalidValue;
  }
  if (e.code === '42501' || e.status === 401 || e.status === 403) return MESSAGES.notAllowed;
  if (e.code === 'session_expired' || e.code === 'refresh_token_not_found') {
    return MESSAGES.sessionExpired;
  }
  return MESSAGES.unknown;
}
