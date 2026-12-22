import type { SupabaseClient } from '@supabase/supabase-js';
import { CHECKLIST_TIMEZONE, formatMonth, todayIn } from '../../src/lib/date.js';
import { fetchAll } from '../../src/lib/paging.js';
import { toAnswers, toTrade, type ChecklistRow, type ProfileRow, type TradeRow } from '../../src/lib/rows.js';
import { calcScore, inPeriod, NOT_FILLED, type Score } from '../../src/lib/score.js';
import { calcPnl, SIDE_LABELS } from '../../src/lib/trade.js';
import type { SheetSyncStatus } from '../../src/services/contracts.js';
import { googleSettings, replaceTabs, type Cell, type Tab } from '../_lib/google.js';
import { adminOnly, HttpError } from '../_lib/server.js';

/*
 * GET  /api/admin/sheet-sync    is it set up, and how did the last sync go
 * POST /api/admin/sheet-sync    copy everything to the Sheet now
 */

/** A sync that has run longer than this was cut off, so a new one may start. */
const STUCK_AFTER_MS = 2 * 60_000;

interface StatusRow {
  running_since: string | null;
  last_success_at: string | null;
  trade_rows: number;
  checklist_rows: number;
  user_rows: number;
  last_error_at: string | null;
  last_error: string | null;
}

async function readStatus(db: SupabaseClient): Promise<SheetSyncStatus> {
  const { data, error } = await db.from('sheet_sync_status').select('*').eq('id', 1).single<StatusRow>();
  if (error) throw error;
  const settings = googleSettings();
  return {
    configured: settings !== null,
    sheetUrl: settings && `https://docs.google.com/spreadsheets/d/${settings.sheetId}/edit`,
    running: data.running_since !== null && Date.parse(data.running_since) > Date.now() - STUCK_AFTER_MS,
    lastSuccessAt: data.last_success_at,
    tradeRows: data.trade_rows,
    checklistRows: data.checklist_rows,
    userRows: data.user_rows,
    lastErrorAt: data.last_error_at,
    lastError: data.last_error,
  };
}

async function saveStatus(db: SupabaseClient, patch: Partial<StatusRow>) {
  const { error } = await db.from('sheet_sync_status').update(patch).eq('id', 1);
  if (error) throw error;
}

/** Only one sync at a time, or two could mix their rows. */
async function claim(db: SupabaseClient) {
  const stuck = new Date(Date.now() - STUCK_AFTER_MS).toISOString();
  const { data, error } = await db
    .from('sheet_sync_status')
    .update({ running_since: new Date().toISOString() })
    .eq('id', 1)
    .or(`running_since.is.null,running_since.lt.${stuck}`)
    .select('id');
  if (error) throw error;
  if (!data.length) throw new HttpError(409, 'conflict', 'A sync is already running. Wait a minute and try again.');
}

const yesNo = (value: boolean) => (value ? 'Yes' : 'No');
const percent = (score: Score): Cell => score.percent ?? NOT_FILLED;

function buildTabs(profiles: ProfileRow[], trades: TradeRow[], checklists: ChecklistRow[]): Tab[] {
  const today = todayIn(CHECKLIST_TIMEZONE);
  const month = today.slice(0, 7);
  const year = today.slice(0, 4);
  const people = new Map(profiles.map((p) => [p.id, p]));
  const who = (id: string): Cell[] => [people.get(id)?.name ?? '', people.get(id)?.email ?? ''];

  return [
    {
      title: 'Trades',
      header: [
        'Name', 'Email', 'Date', 'Time', 'Symbol', 'Side', 'Quantity', 'Entry price', 'Stop loss', 'Target',
        'Exit price', 'Fees', 'Net P&L', 'Currency', 'Status', 'Strategy', 'Emotion', 'Notes', 'Trade ID',
      ],
      rows: trades.map((row) => {
        const t = toTrade(row);
        return [
          ...who(t.userId), t.date, t.time, t.symbol, SIDE_LABELS[t.side], t.quantity, t.entryPrice,
          t.stopLoss ?? '', t.target ?? '', t.exitPrice ?? '', t.fees, calcPnl(t) ?? '',
          people.get(t.userId)?.currency ?? '', t.status === 'open' ? 'Open' : 'Closed',
          t.strategy, t.emotion ?? '', t.notes, t.id,
        ];
      }),
    },
    {
      title: 'Daily Checklist',
      header: [
        'Name', 'Email', 'Date', 'Followed stop loss and target', 'Overtraded', 'Followed strategy',
        'Points', 'Score %', 'Reason 1', 'Reason 2', 'Reason 3',
      ],
      rows: checklists.map((c) => {
        const score = calcScore([toAnswers(c)]);
        return [
          ...who(c.user_id), c.date, yesNo(c.followed_sl_target), yesNo(c.overtraded), yesNo(c.followed_strategy),
          score.points, percent(score), c.reason1 ?? '', c.reason2 ?? '', c.reason3 ?? '',
        ];
      }),
    },
    {
      title: 'User Scores',
      header: [
        'Name', 'Email', 'Role', 'Active', `Today % (${today})`, `This month % (${formatMonth(month)})`,
        `This year % (${year})`, 'Filled days this month', 'Filled days this year',
      ],
      rows: profiles.map((p) => {
        const days = checklists.filter((c) => c.user_id === p.id).map(toAnswers);
        const monthScore = calcScore(inPeriod(days, month));
        const yearScore = calcScore(inPeriod(days, year));
        return [
          p.name, p.email, p.role === 'admin' ? 'Admin' : 'User', yesNo(p.is_active),
          percent(calcScore(days.filter((d) => d.date === today))), percent(monthScore), percent(yearScore),
          monthScore.filledDays, yearScore.filledDays,
        ];
      }),
    },
  ];
}

export const GET = adminOnly(({ db }) => readStatus(db));

export const POST = adminOnly(async ({ db }) => {
  const settings = googleSettings();
  if (!settings) throw new HttpError(400, 'invalid', 'Google Sheets is not set up yet. Follow the README.');
  await claim(db);
  try {
    const newestFirst = { ascending: false };
    const [profiles, trades, checklists] = await Promise.all([
      fetchAll<ProfileRow>((from, to) =>
        db.from('profiles').select('*', { count: 'exact' }).order('name').order('id').range(from, to),
      ),
      fetchAll<TradeRow>((from, to) =>
        db.from('trades').select('*', { count: 'exact' }).order('date', newestFirst).order('time', newestFirst).order('id').range(from, to),
      ),
      fetchAll<ChecklistRow>((from, to) =>
        db.from('daily_checklists').select('*', { count: 'exact' }).order('date', newestFirst).order('id').range(from, to),
      ),
    ]);
    await replaceTabs(settings, buildTabs(profiles, trades, checklists));
    await saveStatus(db, {
      running_since: null,
      last_success_at: new Date().toISOString(),
      trade_rows: trades.length,
      checklist_rows: checklists.length,
      user_rows: profiles.length,
      last_error_at: null,
      last_error: null,
    });
  } catch (e) {
    const message = e instanceof HttpError ? e.message : 'The server had a problem. Try again in a moment.';
    await saveStatus(db, { running_since: null, last_error_at: new Date().toISOString(), last_error: message });
    throw e;
  }
  return readStatus(db);
});
