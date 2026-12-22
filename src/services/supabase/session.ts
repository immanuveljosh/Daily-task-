import type { ProfileRow } from '@/lib/rows';
import { ApiError } from '../contracts';
import { supabase } from './client';
import { run, toApiError } from './errors';

const DEACTIVATED = 'This account is deactivated or was deleted. Contact your admin.';

const listeners = new Set<() => void>();
/** Makes the app check again who is signed in and what they may do. */
export const notify = () => listeners.forEach((listener) => listener());

let knownUserId: string | null | undefined;
let ownChanges = 0;

/** Wraps a login or logout made by this tab, so it is not reported as an outside change. */
export async function ownChange<T>(work: () => Promise<T>): Promise<T> {
  ownChanges++;
  try {
    return await work();
  } finally {
    const { data } = await supabase.auth.getSession();
    knownUserId = data.session?.user.id ?? null;
    ownChanges--;
  }
}

supabase.auth.onAuthStateChange((event, session) => {
  if (ownChanges) return;
  const id = session?.user.id ?? null;
  const changed = event !== 'INITIAL_SESSION' && id !== knownUserId;
  knownUserId = id;
  // Supabase must finish this callback before it can answer another call.
  if (changed) setTimeout(notify, 0);
});

export function onSessionChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function getSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    const known = toApiError(error);
    // An ended session is the same as no session. Being offline is not.
    if (known.code !== 'unauthorized') throw known;
  }
  return data.session;
}

export async function requireUserId(): Promise<string> {
  const session = await getSession();
  if (!session) throw new ApiError('unauthorized', 'Your session has ended. Log in again to continue.');
  return session.user.id;
}

/** The database hides everything from a deactivated user, their own profile included. */
export async function loadProfile(userId: string): Promise<ProfileRow> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle<ProfileRow>();
  if (error) throw error;
  if (!data) throw new ApiError('deactivated', DEACTIVATED);
  return data;
}

/**
 * Runs a data request for the signed-in user. "Nothing found" and "not allowed" can also mean
 * that the account was just deactivated, so in those cases the profile is checked again.
 */
export function asUser<T>(work: (userId: string) => Promise<T>): Promise<T> {
  return run(async () => {
    const userId = await requireUserId();
    const recheck = async () => {
      try {
        await loadProfile(userId);
      } catch (e) {
        if (e instanceof ApiError && e.code === 'deactivated') notify();
        throw e;
      }
    };
    try {
      const result = await work(userId);
      if (result === null || (Array.isArray(result) && result.length === 0)) await recheck();
      return result;
    } catch (e) {
      const error = toApiError(e);
      if (error.code === 'forbidden' || error.code === 'not_found') await recheck();
      if (error.code === 'unauthorized') notify();
      throw error;
    }
  });
}
