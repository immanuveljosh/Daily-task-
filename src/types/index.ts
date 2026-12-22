export type Role = 'user' | 'admin';
export type UserStatus = 'active' | 'inactive';
export type Theme = 'light' | 'dark';

/** Calendar day, always `YYYY-MM-DD`. */
export type DateString = string;
/** ISO 8601 timestamp in UTC. */
export type Timestamp = string;

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  currency: string;
  timezone: string;
  theme: Theme;
  createdAt: Timestamp;
  lastLoginAt: Timestamp | null;
  lastActiveAt: Timestamp | null;
}

/** The three daily answers. Scores are always calculated from these, never stored. */
export interface ChecklistAnswers {
  followedSlTarget: boolean;
  overtraded: boolean;
  followedStrategy: boolean;
}

export interface ChecklistInput extends ChecklistAnswers {
  reason1?: string;
  reason2?: string;
  reason3?: string;
}

/** One per user per date. */
export interface DailyChecklist extends ChecklistInput {
  id: string;
  userId: string;
  /** The day in Asia/Kolkata. */
  date: DateString;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export const SYMBOLS = ['NIFTY', 'BANK NIFTY', 'SENSEX'] as const;
export type TradeSymbol = (typeof SYMBOLS)[number];
export type Side = 'buy' | 'sell';
export type TradeStatus = 'open' | 'closed';

export const EMOTIONS = [
  'Calm',
  'Confident',
  'Anxious',
  'Fearful',
  'Greedy',
  'FOMO',
  'Frustrated',
  'Bored',
] as const;
export type Emotion = (typeof EMOTIONS)[number];

export interface TradeInput {
  date: DateString;
  /** 24-hour `HH:mm`. */
  time: string;
  symbol: TradeSymbol;
  side: Side;
  quantity: number;
  entryPrice: number;
  stopLoss: number | null;
  target: number | null;
  exitPrice: number | null;
  fees: number;
  strategy: string;
  emotion: Emotion | null;
  notes: string;
  /**
   * A new image as a data URL, or a link to the saved one that works for an hour.
   * Lists leave it out (`null`); only a single trade includes it.
   */
  screenshot: string | null;
  status: TradeStatus;
}

export interface Trade extends TradeInput {
  id: string;
  userId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
