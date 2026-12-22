import { toUser, type ProfileRow } from '@/lib/rows';
import { ApiError, type AuthApi, type ProfileApi } from '../contracts';
import { emailLink, recovery, supabase } from './client';
import { run } from './errors';
import { asUser, getSession, loadProfile, onSessionChange, ownChange } from './session';

const normalise = (email: string) => email.trim().toLowerCase();
const pageUrl = (path: string) => `${location.origin}${path}`;

const signOutHere = () => supabase.auth.signOut({ scope: 'local' });

/** Loads the profile of a fresh session. A deactivated user is signed out again. */
async function openSession(session: { user: { id: string; last_sign_in_at?: string } }) {
  try {
    const profile = await loadProfile(session.user.id);
    // Only for the admin's activity page, so a failure here does not matter.
    void supabase.rpc('touch_last_active').then(() => undefined);
    return toUser(profile, session.user.last_sign_in_at ?? null);
  } catch (e) {
    if (e instanceof ApiError && e.code === 'deactivated') await ownChange(signOutHere);
    throw e;
  }
}

export const authApi: AuthApi = {
  getCurrentUser: () =>
    run(async () => {
      const session = await getSession();
      return session && openSession(session);
    }),

  login: (email, password) =>
    run(async () => {
      emailLink.error = null;
      recovery.end();
      const { data, error } = await ownChange(() =>
        supabase.auth.signInWithPassword({ email: normalise(email), password }),
      );
      if (error) throw error;
      return openSession(data.session);
    }),

  signup: ({ name, email, password }) =>
    run(async () => {
      emailLink.error = null;
      const { data, error } = await ownChange(() =>
        supabase.auth.signUp({
          email: normalise(email),
          password,
          options: { data: { name: name.trim() }, emailRedirectTo: pageUrl('/login') },
        }),
      );
      if (error) throw error;
      if (data.session) return openSession(data.session);
      // Supabase answers like this when the email already has a verified account.
      if (data.user?.identities?.length === 0)
        throw new ApiError('conflict', 'An account with this email already exists. Log in, or reset your password.');
      return null;
    }),

  resendVerification: (email) =>
    run(async () => {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: normalise(email),
        options: { emailRedirectTo: pageUrl('/login') },
      });
      if (error) throw error;
    }),

  logout: () =>
    run(async () => {
      recovery.end();
      // The session in this browser is removed even if the server cannot be reached.
      await ownChange(signOutHere);
    }),

  requestPasswordReset: (email) =>
    run(async () => {
      const { error } = await supabase.auth.resetPasswordForEmail(normalise(email), {
        redirectTo: pageUrl('/reset-password'),
      });
      if (error) throw error;
    }),

  canResetPassword: () => run(async () => recovery.isActive() && (await getSession()) !== null),

  resetPassword: (password) =>
    run(async () => {
      if (!recovery.isActive() || !(await getSession()))
        throw new ApiError('invalid', 'This reset link has expired or was already used. Request a new one.');
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      recovery.end();
      // Whoever knew the old password is signed out everywhere.
      await ownChange(async () => {
        const { error: failed } = await supabase.auth.signOut({ scope: 'global' });
        if (failed) await signOutHere();
      });
    }),

  getLinkError: () => emailLink.error,

  onSessionChange,
};

export const profileApi: ProfileApi = {
  update: ({ name, currency, timezone, theme }) =>
    asUser(async (userId) => {
      const { data, error } = await supabase
        .from('profiles')
        .update({ name: name?.trim(), currency, timezone, theme })
        .eq('id', userId)
        .select()
        .maybeSingle<ProfileRow>();
      if (error) throw error;
      if (!data) throw new ApiError('not_found', 'Your profile was not found.');
      return toUser(data, (await getSession())?.user.last_sign_in_at ?? null);
    }),

  changePassword: (current, next) =>
    run(async () => {
      const email = (await getSession())?.user.email;
      if (!email) throw new ApiError('unauthorized', 'Your session has ended. Log in again to continue.');
      await ownChange(async () => {
        const { error } = await supabase.auth.signInWithPassword({ email, password: current });
        if (error?.code === 'invalid_credentials') throw new ApiError('invalid', 'Your current password is incorrect.');
        if (error) throw error;
      });
      const { error } = await supabase.auth.updateUser({ password: next, current_password: current });
      if (error) throw error;
      // Other devices must log in with the new password.
      await supabase.auth.signOut({ scope: 'others' });
    }),
};
