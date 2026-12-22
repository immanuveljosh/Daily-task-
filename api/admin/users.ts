import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { fetchAll } from '../../src/lib/paging.js';
import { toUser, type ProfileRow } from '../../src/lib/rows.js';
import { adminOnly, HttpError } from '../_lib/server.js';

/*
 * GET    /api/admin/users            all users with their last login and counts
 * POST   /api/admin/users            add a user
 * PATCH  /api/admin/users?id=…       change name, email, role, status or password
 * DELETE /api/admin/users?id=…       delete a user and everything they own
 */

const LAST_ADMIN = 'This is the last active admin. Make another user an admin first.';

const name = z.string().trim().min(2).max(60);
const email = z.string().trim().toLowerCase().pipe(z.email());
const password = z.string().min(8).max(72).regex(/[A-Za-z]/).regex(/\d/);
const role = z.enum(['user', 'admin']);
const status = z.enum(['active', 'inactive']);

const createInput = z.object({ name, email, role, status, password });
const updateInput = z
  .object({ name, email, role, status, password: z.union([z.literal(''), password]) })
  .partial();

async function readBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  const result = schema.safeParse(await request.json().catch(() => null));
  if (!result.success) throw new HttpError(400, 'invalid', 'Some values are missing or not allowed.');
  return result.data;
}

function readId(request: Request): string {
  const id = z.uuid().safeParse(new URL(request.url).searchParams.get('id'));
  if (!id.success) throw new HttpError(400, 'invalid', 'The user id is missing or not valid.');
  return id.data;
}

async function getProfile(db: SupabaseClient, id: string): Promise<ProfileRow> {
  const { data, error } = await db.from('profiles').select('*').eq('id', id).maybeSingle<ProfileRow>();
  if (error) throw error;
  if (!data) throw new HttpError(404, 'not_found', 'This user no longer exists.');
  return data;
}

/** A clear message for the usual case. The database checks this again, also when two admins act at once. */
async function assertNotLastAdmin(db: SupabaseClient, user: ProfileRow) {
  if (user.role !== 'admin' || !user.is_active) return;
  const { count, error } = await db
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'admin')
    .eq('is_active', true)
    .neq('id', user.id);
  if (error) throw error;
  if (!count) throw new HttpError(409, 'conflict', LAST_ADMIN);
}

async function saveProfile(db: SupabaseClient, id: string, patch: Partial<ProfileRow>): Promise<ProfileRow> {
  if (Object.values(patch).every((v) => v === undefined)) return getProfile(db, id);
  const { data, error } = await db.from('profiles').update(patch).eq('id', id).select().maybeSingle<ProfileRow>();
  if (error?.message.includes('last_active_admin')) throw new HttpError(409, 'conflict', LAST_ADMIN);
  if (error) throw error;
  if (!data) throw new HttpError(404, 'not_found', 'This user no longer exists.');
  return data;
}

function authProblem(error: { code?: string; status?: number }): Error {
  if (error.code === 'email_exists' || error.code === 'user_already_exists')
    return new HttpError(409, 'conflict', 'An account with this email already exists.');
  if (error.code === 'weak_password')
    return new HttpError(400, 'invalid', 'This password is too easy to guess. Choose a stronger one.');
  if (error.code === 'user_not_found') return new HttpError(404, 'not_found', 'This user no longer exists.');
  return error as Error;
}

const toActive = (value: 'active' | 'inactive' | undefined) => (value === undefined ? undefined : value === 'active');

/** Files are not removed by the database when a user is deleted, so it happens here. */
async function deleteScreenshots(db: SupabaseClient, id: string) {
  const bucket = db.storage.from('screenshots');
  for (;;) {
    const { data, error } = await bucket.list(id, { limit: 100 });
    if (error) throw error;
    if (!data.length) return;
    const removed = await bucket.remove(data.map((file) => `${id}/${file.name}`));
    if (removed.error) throw removed.error;
    if (!removed.data.length) throw new Error('Screenshots could not be removed.');
  }
}

async function lastLogins(db: SupabaseClient): Promise<Map<string, string | null>> {
  const result = new Map<string, string | null>();
  const perPage = 1000;
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    for (const user of data.users) result.set(user.id, user.last_sign_in_at ?? null);
    if (data.users.length < perPage) return result;
  }
}

interface Counts {
  user_id: string;
  entry_count: number;
  filled_days: number;
}

export const GET = adminOnly(async ({ db }) => {
  const [profiles, counts, logins] = await Promise.all([
    fetchAll<ProfileRow>((from, to) =>
      db.from('profiles').select('*', { count: 'exact' }).order('created_at').order('id').range(from, to),
    ),
    fetchAll<Counts>((from, to) =>
      db.rpc('user_counts', {}, { count: 'exact' }).order('user_id').range(from, to),
    ),
    lastLogins(db),
  ]);
  const byUser = new Map(counts.map((c) => [c.user_id, c]));
  return profiles.map((profile) => ({
    user: toUser(profile, logins.get(profile.id) ?? null),
    entryCount: byUser.get(profile.id)?.entry_count ?? 0,
    filledDays: byUser.get(profile.id)?.filled_days ?? 0,
  }));
});

export const POST = adminOnly(async ({ db, request }) => {
  const input = await readBody(request, createInput);
  const { data, error } = await db.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { name: input.name },
  });
  if (error) throw authProblem(error);
  try {
    return toUser(
      await saveProfile(db, data.user.id, { name: input.name, role: input.role, is_active: toActive(input.status) }),
    );
  } catch (e) {
    await db.auth.admin.deleteUser(data.user.id);
    throw e;
  }
});

export const PATCH = adminOnly(async ({ db, admin, request }) => {
  const id = readId(request);
  const input = await readBody(request, updateInput);
  const user = await getProfile(db, id);

  const losesAdmin = input.role === 'user' || input.status === 'inactive';
  if (losesAdmin) await assertNotLastAdmin(db, user);
  if (losesAdmin && id === admin.id)
    throw new HttpError(400, 'invalid', 'You cannot remove your own admin access. Ask another admin.');

  // The login first: a taken email is the likeliest problem, and then nothing has changed yet.
  const newEmail = input.email && input.email !== user.email ? input.email : undefined;
  if (newEmail || input.password) {
    const { error } = await db.auth.admin.updateUserById(id, {
      ...(newEmail && { email: newEmail, email_confirm: true }),
      ...(input.password && { password: input.password }),
    });
    if (error) throw authProblem(error);
  }
  return toUser(await saveProfile(db, id, { name: input.name, role: input.role, is_active: toActive(input.status) }));
});

export const DELETE = adminOnly(async ({ db, admin, request }) => {
  const id = readId(request);
  await assertNotLastAdmin(db, await getProfile(db, id));
  if (id === admin.id) throw new HttpError(400, 'invalid', 'You cannot delete your own account. Ask another admin.');

  // Switched off first, so the user cannot add a file while the files are being removed.
  await saveProfile(db, id, { is_active: false });
  await deleteScreenshots(db, id);
  const { error } = await db.auth.admin.deleteUser(id);
  if (error) throw authProblem(error);
});
