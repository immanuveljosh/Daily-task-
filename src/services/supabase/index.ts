import type { Api } from '../contracts';
import { adminApi } from './admin';
import { authApi, profileApi } from './auth';
import { checklistsApi } from './checklists';
import { tradesApi } from './trades';

const THEME_KEY = 'tj.theme'; // Also read by the inline script in index.html.

export const supabaseApi: Api = {
  auth: authApi,
  profile: profileApi,
  checklists: checklistsApi,
  trades: tradesApi,
  admin: adminApi,
  // The one setting kept in the browser, so dark mode does not flash white before login.
  device: {
    getTheme: () => (localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'),
    setTheme: (theme) => localStorage.setItem(THEME_KEY, theme),
  },
};
