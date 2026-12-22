import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ApiErrorCode } from '../../src/services/contracts.js';

/** An error whose message may be shown to the admin. Anything else becomes a general message. */
export class HttpError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  constructor(status: number, code: ApiErrorCode, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface Admin {
  id: string;
}

const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

function connect(): SupabaseClient {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    const missing = url ? 'SUPABASE_SECRET_KEY' : 'VITE_SUPABASE_URL';
    throw new HttpError(500, 'server', `The server setting ${missing} is missing. Add it and deploy again.`);
  }
  // The secret key skips every database rule, so nothing may use this client before `requireAdmin`.
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Asks Supabase if the login token is valid, then reads the role as it is right now. */
async function requireAdmin(db: SupabaseClient, request: Request): Promise<Admin> {
  const token = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
  const ended = new HttpError(401, 'unauthorized', 'Your session has ended. Log in again to continue.');
  if (!token) throw ended;
  const { data, error } = await db.auth.getUser(token);
  if (error && (error.status ?? 0) >= 500) throw error;
  if (error || !data.user) throw ended;

  const profile = await db.from('profiles').select('role, is_active').eq('id', data.user.id).maybeSingle();
  if (profile.error) throw profile.error;
  if (profile.data?.role !== 'admin' || !profile.data.is_active)
    throw new HttpError(403, 'forbidden', 'Only an active admin can do this.');
  return { id: data.user.id };
}

type Work = (context: { db: SupabaseClient; admin: Admin; request: Request }) => Promise<unknown>;

/** Every admin function goes through here, so none can forget the login and role check. */
export const adminOnly = (work: Work) => async (request: Request): Promise<Response> => {
  try {
    const db = connect();
    const admin = await requireAdmin(db, request);
    return json(200, { data: (await work({ db, admin, request })) ?? null });
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: { code: e.code, message: e.message } });
    console.error(e);
    return json(500, { error: { code: 'server', message: 'The server had a problem. Try again in a moment.' } });
  }
};
