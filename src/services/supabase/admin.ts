import { CHECKLIST_TIMEZONE, nowIn, todayIn } from '@/lib/date';
import { fetchAll } from '@/lib/paging';
import { toAnswers, toChecklist, toUser, type AnswersRow, type ChecklistRow, type ProfileRow } from '@/lib/rows';
import { calcScore, inPeriod } from '@/lib/score';
import type { User } from '@/types';
import { ApiError, type AdminApi, type SheetSyncStatus, type UserActivity } from '../contracts';
import { supabase } from './client';
import { run } from './errors';
import { asUser, getSession, notify } from './session';

const TIMEOUT_MS = 90_000;

/** Calls our own server functions in `/api`. They check the token and the admin role themselves. */
function callServer<T>(method: string, path: string, body?: unknown): Promise<T> {
  return run(async () => {
    const session = await getSession();
    if (!session) throw new ApiError('unauthorized', 'Your session has ended. Log in again to continue.');
    const response = await fetch(path, {
      method,
      headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new ApiError(
        'server',
        response.status >= 500
          ? 'The server took too long or stopped. Try again in a moment.'
          : 'The admin server functions are not running here. Use "npm run dev", or the site on Vercel.',
      );
    }
    const result = (await response.json()) as { data?: T; error?: { code: ApiError['code']; message: string } };
    if (result.error) {
      const { code, message } = result.error;
      // For example: this admin was demoted or deactivated a moment ago.
      if (code === 'unauthorized' || code === 'forbidden') notify();
      throw new ApiError(code, message);
    }
    return result.data as T;
  });
}

const USERS = '/api/admin/users';
const SHEET = '/api/admin/sheet-sync';
const oneUser = (id: string) => `${USERS}?id=${encodeURIComponent(id)}`;

const loadActivity = async () =>
  (await callServer<UserActivity[]>('GET', USERS)).sort((a, b) =>
    (b.user.lastActiveAt ?? '').localeCompare(a.user.lastActiveAt ?? ''),
  );

export const adminApi: AdminApi = {
  overview: async () => {
    const activity = await loadActivity();
    const users = activity.map((a) => a.user);
    const today = todayIn(CHECKLIST_TIMEZONE);
    return {
      totalUsers: users.length,
      activeToday: users.filter(
        (u) => u.lastActiveAt && nowIn(CHECKLIST_TIMEZONE, new Date(u.lastActiveAt)).date === today,
      ).length,
      totalEntries: activity.reduce((n, a) => n + a.entryCount, 0),
      inactiveUsers: users.filter((u) => u.status === 'inactive').length,
      recent: activity.slice(0, 5),
    };
  },

  listUsers: async () =>
    (await callServer<UserActivity[]>('GET', USERS)).map((a) => a.user).sort((a, b) => a.name.localeCompare(b.name)),

  createUser: (input) => callServer<User>('POST', USERS, input),
  updateUser: (id, input) => callServer<User>('PATCH', oneUser(id), input),
  setUserStatus: (id, status) => callServer<User>('PATCH', oneUser(id), { status }),
  deleteUser: async (id) => {
    await callServer('DELETE', oneUser(id));
  },
  activity: loadActivity,

  // Scores are read straight from the database, whose rules let only active admins see all rows.
  scores: (month) =>
    asUser(async () => {
      const year = month.slice(0, 4);
      const today = todayIn(CHECKLIST_TIMEZONE);
      const [profiles, answers, first] = await Promise.all([
        fetchAll<ProfileRow>((from, to) =>
          supabase.from('profiles').select('*', { count: 'exact' }).order('name').order('id').range(from, to),
        ),
        fetchAll<AnswersRow>((from, to) =>
          supabase
            .from('daily_checklists')
            .select('user_id, date, followed_sl_target, overtraded, followed_strategy', { count: 'exact' })
            .or(`and(date.gte.${year}-01-01,date.lte.${year}-12-31),date.eq.${today}`)
            .order('id')
            .range(from, to),
        ),
        supabase.from('daily_checklists').select('date').order('date').limit(1).maybeSingle<{ date: string }>(),
      ]);
      if (first.error) throw first.error;

      const byUser = new Map<string, AnswersRow[]>();
      for (const row of answers) {
        const own = byUser.get(row.user_id);
        if (own) own.push(row);
        else byUser.set(row.user_id, [row]);
      }
      return {
        firstDate: first.data?.date ?? null,
        rows: profiles.map((profile) => {
          const days = (byUser.get(profile.id) ?? []).map(toAnswers);
          return {
            user: toUser(profile),
            today: calcScore(days.filter((d) => d.date === today)),
            month: calcScore(inPeriod(days, month)),
            year: calcScore(inPeriod(days, year)),
          };
        }),
      };
    }),

  userChecklists: (id) =>
    asUser(async () => {
      const profile = await supabase.from('profiles').select('*').eq('id', id).maybeSingle<ProfileRow>();
      if (profile.error) throw profile.error;
      if (!profile.data) throw new ApiError('not_found', 'This user no longer exists.');
      const rows = await fetchAll<ChecklistRow>((from, to) =>
        supabase.from('daily_checklists').select('*', { count: 'exact' }).eq('user_id', id).order('date').range(from, to),
      );
      return { user: toUser(profile.data), checklists: rows.map(toChecklist) };
    }),

  sheetStatus: () => callServer<SheetSyncStatus>('GET', SHEET),
  syncSheet: () => callServer<SheetSyncStatus>('POST', SHEET),
};
