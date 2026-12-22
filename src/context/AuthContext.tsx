import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError, type ProfilePatch } from '@/services';
import type { Theme, User } from '@/types';

type EndReason = 'logout' | 'expired' | 'deactivated' | null;

interface AuthValue {
  user: User | null;
  loading: boolean;
  /** Set if the first session check failed, for example when offline. */
  error: Error | null;
  /** Why the last session ended. Used to word the login page. */
  endReason: EndReason;
  retry: () => void;
  login: (email: string, password: string) => Promise<void>;
  /** False when the person must first open the link in their email. */
  signup: (input: { name: string; email: string; password: string }) => Promise<boolean>;
  resetPassword: (password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (patch: ProfilePatch) => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  api.device.setTheme(theme);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [endReason, setEndReason] = useState<EndReason>(null);
  const signedIn = useRef(false);

  const start = useCallback((next: User) => {
    signedIn.current = true;
    setUser(next);
    setEndReason(null);
    applyTheme(next.theme);
  }, []);

  const end = useCallback((reason: EndReason) => {
    if (signedIn.current || reason === 'deactivated') setEndReason(reason);
    signedIn.current = false;
    setUser(null);
  }, []);

  const check = useCallback(async () => {
    setError(null);
    try {
      const current = await api.auth.getCurrentUser();
      if (current) start(current);
      else end('expired');
    } catch (e) {
      if (e instanceof ApiError && e.code === 'deactivated') end('deactivated');
      else if (!signedIn.current) setError(e as Error);
    } finally {
      setLoading(false);
    }
  }, [start, end]);

  useEffect(() => {
    void check();
    return api.auth.onSessionChange(() => void check());
  }, [check]);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      loading,
      error,
      endReason,
      retry: () => {
        setLoading(true);
        void check();
      },
      login: async (email, password) => start(await api.auth.login(email, password)),
      signup: async (input) => {
        const created = await api.auth.signup(input);
        if (created) start(created);
        return created !== null;
      },
      resetPassword: async (password) => {
        await api.auth.resetPassword(password);
        end('logout');
      },
      logout: async () => {
        await api.auth.logout();
        end('logout');
      },
      updateProfile: async (patch) => {
        const updated = await api.profile.update(patch);
        setUser(updated);
        applyTheme(updated.theme);
      },
    }),
    [user, loading, error, endReason, check, start, end],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

/** For pages behind a route guard, where someone is always signed in. */
export function useUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('useUser needs a signed-in user');
  return user;
}
