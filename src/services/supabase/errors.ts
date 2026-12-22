import { ApiError } from '../contracts';

const NETWORK = 'The server could not be reached. Check your connection and try again.';
const SESSION = 'Your session has ended. Log in again to continue.';

interface RawError {
  message?: string;
  code?: string;
  status?: number;
  statusCode?: string | number;
  name?: string;
}

const AUTH_MESSAGES: Record<string, [ApiError['code'], string]> = {
  invalid_credentials: ['invalid', 'The email or password is incorrect.'],
  email_not_confirmed: ['unverified', 'Verify your email first. Open the link we sent you, then log in.'],
  user_already_exists: ['conflict', 'An account with this email already exists.'],
  email_exists: ['conflict', 'An account with this email already exists.'],
  email_address_invalid: ['invalid', 'This email address is not accepted. Check it, or use another one.'],
  email_address_not_authorized: ['invalid', 'Email sending is not fully set up yet, so this address cannot get emails. Contact the admin.'],
  over_email_send_rate_limit: ['invalid', 'Too many emails were sent. Wait a while and try again.'],
  over_request_rate_limit: ['invalid', 'Too many attempts. Wait a few minutes and try again.'],
  same_password: ['invalid', 'Choose a password that is different from your current one.'],
  weak_password: ['invalid', 'This password is too easy to guess. Choose a stronger one.'],
  signup_disabled: ['forbidden', 'New sign ups are turned off.'],
  user_banned: ['deactivated', 'This account is blocked. Contact your admin.'],
  session_not_found: ['unauthorized', SESSION],
  session_expired: ['unauthorized', SESSION],
  refresh_token_not_found: ['unauthorized', SESSION],
  refresh_token_already_used: ['unauthorized', SESSION],
  bad_jwt: ['unauthorized', SESSION],
};

/** Turns any Supabase or network error into a message that is safe to show. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const e = (error ?? {}) as RawError;
  const status = Number(e.status ?? e.statusCode ?? 0);
  const known = e.code ? AUTH_MESSAGES[e.code] : undefined;
  if (known) return new ApiError(...known);

  switch (e.code) {
    case 'PGRST301':
    case 'PGRST302':
    case 'PGRST303':
      return new ApiError('unauthorized', SESSION);
    case '42501':
      return new ApiError('forbidden', 'You do not have access to do this.');
    case '22P02':
      return new ApiError('not_found', 'This was not found. It may have been deleted.');
    case '23505':
      return new ApiError('conflict', 'This already exists.');
    case '23514':
    case '22003':
    case '22001':
      return new ApiError('invalid', 'One of the values is not allowed. Check the form and try again.');
    case 'P0001': // A message written in our own SQL.
      return new ApiError('invalid', e.message ?? 'This change is not allowed.');
    case '42P01':
    case 'PGRST205':
      return new ApiError('server', 'The database is not set up yet. Run the SQL files from the README.');
  }
  if (e.name === 'AuthSessionMissingError' || status === 401) return new ApiError('unauthorized', SESSION);
  if (status === 413) return new ApiError('invalid', 'Choose an image smaller than 5 MB.');
  if (status === 429) return new ApiError('invalid', 'Too many attempts. Wait a few minutes and try again.');
  if (status >= 500) return new ApiError('server', 'The server had a problem. Try again in a moment.');
  if (status >= 400) return new ApiError('invalid', 'The server did not accept this. Check it and try again.');
  return new ApiError('network', NETWORK);
}

/** Runs a service call so that it only ever throws `ApiError`. */
export async function run<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (e) {
    throw toApiError(e);
  }
}
