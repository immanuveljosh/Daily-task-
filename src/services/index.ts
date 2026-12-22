import type { Api } from './contracts';
import { supabaseApi } from './supabase';

/** The only door to data. Pages never talk to Supabase or the server functions themselves. */
export const api: Api = supabaseApi;

export { isConfigured } from './supabase/client';
export * from './contracts';
