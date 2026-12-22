import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/** False until both settings are filled in. The app then shows how to set them up. */
export const isConfigured = Boolean(url && key);

const RECOVERY_KEY = 'tj.recovery';

/**
 * Links in Supabase emails come back to the app with the result after the `#`. Read it
 * before the client starts, because the client removes it from the address.
 */
function readEmailLink(): { error: string | null } {
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.has('error') || hash.has('error_code')) {
    history.replaceState(null, '', location.pathname + location.search);
    return {
      error:
        hash.get('error_code') === 'otp_expired'
          ? 'This email link has expired or was already used.'
          : 'This email link did not work.',
    };
  }
  if (hash.get('type') === 'recovery') {
    // Remembered for this tab, so refreshing the page keeps the form open.
    sessionStorage.setItem(RECOVERY_KEY, '1');
    // If the redirect address is not on Supabase's allowed list, the link opens the home page.
    history.replaceState(null, '', `/reset-password${location.hash}`);
  }
  return { error: null };
}

export const emailLink = readEmailLink();

export const recovery = {
  isActive: () => sessionStorage.getItem(RECOVERY_KEY) === '1',
  end: () => sessionStorage.removeItem(RECOVERY_KEY),
};

const TIMEOUT_MS = 30_000;

/** A lost connection should end in an error with a retry button, not an endless spinner. */
const fetchWithTimeout: typeof fetch = (input, init) => {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  return fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout });
};

/** Uses the publishable key only. What it may read or change is decided by the database rules. */
export const supabase = createClient(url || 'http://not-configured.invalid', key || 'not-configured', {
  // "implicit" lets an email link work on a different device from the one that asked for it.
  auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  global: { fetch: fetchWithTimeout },
});
