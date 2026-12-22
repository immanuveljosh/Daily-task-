import type { ChecklistAnswers, DailyChecklist, Emotion, Side, Theme, Trade, TradeStatus, TradeSymbol, User } from '@/types';

/*
 * The database tables use snake_case names. These types and functions turn a row into the
 * shape the app uses. Shared by the browser and the server functions.
 */

export interface ProfileRow {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  is_active: boolean;
  currency: string;
  timezone: string;
  theme: Theme;
  created_at: string;
  last_active_at: string | null;
}

export interface AnswersRow {
  user_id: string;
  date: string;
  followed_sl_target: boolean;
  overtraded: boolean;
  followed_strategy: boolean;
}

export interface ChecklistRow extends AnswersRow {
  id: string;
  reason1: string | null;
  reason2: string | null;
  reason3: string | null;
  created_at: string;
  updated_at: string;
}

export interface TradeRow {
  id: string;
  user_id: string;
  date: string;
  /** `HH:mm:ss` */
  time: string;
  symbol: TradeSymbol;
  side: Side;
  quantity: number;
  entry_price: number;
  stop_loss: number | null;
  target: number | null;
  exit_price: number | null;
  fees: number;
  strategy: string;
  emotion: Emotion | null;
  notes: string;
  screenshot_path: string | null;
  status: TradeStatus;
  created_at: string;
  updated_at: string;
}

export const toUser = (r: ProfileRow, lastLoginAt: string | null = null): User => ({
  id: r.id,
  name: r.name,
  email: r.email,
  role: r.role,
  status: r.is_active ? 'active' : 'inactive',
  currency: r.currency,
  timezone: r.timezone,
  theme: r.theme,
  createdAt: r.created_at,
  lastLoginAt,
  lastActiveAt: r.last_active_at,
});

export const toAnswers = (r: AnswersRow): ChecklistAnswers & { date: string } => ({
  date: r.date,
  followedSlTarget: r.followed_sl_target,
  overtraded: r.overtraded,
  followedStrategy: r.followed_strategy,
});

export const toChecklist = (r: ChecklistRow): DailyChecklist => ({
  ...toAnswers(r),
  id: r.id,
  userId: r.user_id,
  reason1: r.reason1 ?? undefined,
  reason2: r.reason2 ?? undefined,
  reason3: r.reason3 ?? undefined,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export const toTrade = (r: TradeRow, screenshot: string | null = null): Trade => ({
  id: r.id,
  userId: r.user_id,
  date: r.date,
  time: r.time.slice(0, 5),
  symbol: r.symbol,
  side: r.side,
  quantity: r.quantity,
  entryPrice: r.entry_price,
  stopLoss: r.stop_loss,
  target: r.target,
  exitPrice: r.exit_price,
  fees: r.fees,
  strategy: r.strategy,
  emotion: r.emotion,
  notes: r.notes,
  screenshot,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});
