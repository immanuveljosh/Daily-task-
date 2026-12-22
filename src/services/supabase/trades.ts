import { fetchAll } from '@/lib/paging';
import { toTrade, type TradeRow } from '@/lib/rows';
import { filterTrades, sortTrades, type TradeFilters } from '@/lib/tradeQuery';
import type { TradeInput } from '@/types';
import { ApiError, type TradesApi } from '../contracts';
import { supabase } from './client';
import { asUser } from './session';

const NEWEST = { key: 'date', dir: 'desc' } as const;
const LINK_SECONDS = 60 * 60;
const screenshots = () => supabase.storage.from('screenshots');

const notFound = () => new ApiError('not_found', 'This trade was not found. It may have been deleted.');

const toRow = (t: TradeInput) => ({
  date: t.date,
  time: t.time,
  symbol: t.symbol,
  side: t.side,
  quantity: t.quantity,
  entry_price: t.entryPrice,
  stop_loss: t.stopLoss,
  target: t.target,
  exit_price: t.exitPrice,
  fees: t.fees,
  strategy: t.strategy,
  emotion: t.emotion,
  notes: t.notes,
  status: t.status,
});

async function loadTrades(userId: string, filters: TradeFilters) {
  const rows = await fetchAll<TradeRow>((from, to) => {
    let query = supabase.from('trades').select('*', { count: 'exact' }).eq('user_id', userId);
    if (filters.from) query = query.gte('date', filters.from);
    if (filters.to) query = query.lte('date', filters.to);
    if (filters.symbol) query = query.eq('symbol', filters.symbol);
    if (filters.strategy) query = query.eq('strategy', filters.strategy);
    return query.order('date', { ascending: false }).order('id').range(from, to);
  });
  // Search and win/loss need calculated values, so they are applied here.
  return filterTrades(rows.map((r) => toTrade(r)), filters);
}

/** A new screenshot arrives from the form as a data URL. A saved one is a web link. */
const isNewImage = (screenshot: string | null): screenshot is string => Boolean(screenshot?.startsWith('data:'));

async function upload(userId: string, dataUrl: string): Promise<string> {
  const image = await (await fetch(dataUrl)).blob();
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await screenshots().upload(path, image, { contentType: image.type, cacheControl: '3600' });
  if (error) throw error;
  return path;
}

/** Clean-up only. The trade itself is already saved, so a failure is not shown. */
async function removeFile(path: string | null | undefined) {
  if (path) await screenshots().remove([path]).catch(() => undefined);
}

async function signedUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await screenshots().createSignedUrl(path, LINK_SECONDS);
  if (!error) return data.signedUrl;
  if (/not.?found/i.test(error.message)) return null;
  throw error;
}

export const tradesApi: TradesApi = {
  list: (filters = {}) => asUser(async (userId) => sortTrades(await loadTrades(userId, filters), NEWEST)),

  query: async ({ filters, sort, page, pageSize }) => {
    const matches = await asUser(async (userId) => sortTrades(await loadTrades(userId, filters), sort));
    const current = Math.min(Math.max(1, page), Math.max(1, Math.ceil(matches.length / pageSize)));
    return {
      items: matches.slice((current - 1) * pageSize, current * pageSize),
      total: matches.length,
      page: current,
    };
  },

  strategies: () =>
    asUser(async (userId) => {
      const rows = await fetchAll<Pick<TradeRow, 'strategy'>>((from, to) =>
        supabase
          .from('trades')
          .select('strategy', { count: 'exact' })
          .eq('user_id', userId)
          .neq('strategy', '')
          .order('id')
          .range(from, to),
      );
      return [...new Set(rows.map((r) => r.strategy))].sort((a, b) => a.localeCompare(b));
    }),

  get: (id) =>
    asUser(async (userId) => {
      const { data, error } = await supabase
        .from('trades')
        .select('*')
        .eq('user_id', userId)
        .eq('id', id)
        .maybeSingle<TradeRow>();
      if (error) throw error;
      if (!data) throw notFound();
      return toTrade(data, await signedUrl(data.screenshot_path));
    }),

  create: (input) =>
    asUser(async (userId) => {
      const path = isNewImage(input.screenshot) ? await upload(userId, input.screenshot) : null;
      const { data, error } = await supabase
        .from('trades')
        .insert({ ...toRow(input), user_id: userId, screenshot_path: path })
        .select()
        .single<TradeRow>();
      if (error) {
        await removeFile(path);
        throw error;
      }
      return toTrade(data, input.screenshot);
    }),

  update: (id, input) =>
    asUser(async (userId) => {
      const mine = () => supabase.from('trades').select('screenshot_path').eq('user_id', userId).eq('id', id);
      const before = await mine().maybeSingle<Pick<TradeRow, 'screenshot_path'>>();
      if (before.error) throw before.error;
      if (!before.data) throw notFound();

      const oldPath = before.data.screenshot_path;
      const uploaded = isNewImage(input.screenshot) ? await upload(userId, input.screenshot) : null;
      const path = uploaded ?? (input.screenshot ? oldPath : null);

      const { data, error } = await supabase
        .from('trades')
        .update({ ...toRow(input), screenshot_path: path })
        .eq('user_id', userId)
        .eq('id', id)
        .select()
        .maybeSingle<TradeRow>();
      if (error || !data) {
        await removeFile(uploaded);
        throw error ?? notFound();
      }
      if (oldPath !== path) await removeFile(oldPath);
      return toTrade(data, input.screenshot);
    }),

  remove: (id) =>
    asUser(async (userId) => {
      const { data, error } = await supabase
        .from('trades')
        .delete()
        .eq('user_id', userId)
        .eq('id', id)
        .select('screenshot_path')
        .maybeSingle<Pick<TradeRow, 'screenshot_path'>>();
      if (error) throw error;
      if (!data) throw notFound();
      await removeFile(data.screenshot_path);
    }),
};
