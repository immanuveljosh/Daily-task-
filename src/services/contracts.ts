import type { Score } from '@/lib/score';
import type { TradeFilters, TradeSort } from '@/lib/tradeQuery';
import type {
  ChecklistInput,
  DailyChecklist,
  DateString,
  Role,
  Theme,
  Timestamp,
  Trade,
  TradeInput,
  User,
  UserStatus,
} from '@/types';

/*
 * Everything the UI is allowed to ask for. `services/supabase` is the implementation.
 *
 * No method takes a user id for the signed-in user: it is read from the session, and the
 * database rules check it again.
 */

export type ApiErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'deactivated'
  | 'unverified'
  | 'not_found'
  | 'conflict'
  | 'invalid'
  | 'network'
  | 'server';

/** The only error type services throw. `message` is safe to show to the user. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export interface AuthApi {
  /**
   * The signed-in user, or `null`. Also records that the user is active.
   * A deactivated user is signed out and gets a `deactivated` error.
   */
  getCurrentUser(): Promise<User | null>;
  login(email: string, password: string): Promise<User>;
  /** Always a normal user. `null` means the person must first open the link in their email. */
  signup(input: { name: string; email: string; password: string }): Promise<User | null>;
  resendVerification(email: string): Promise<void>;
  logout(): Promise<void>;
  /** Emails a link. Succeeds whether or not the email has an account. */
  requestPasswordReset(email: string): Promise<void>;
  /** True after opening a valid reset link in this tab. */
  canResetPassword(): Promise<boolean>;
  /** Also signs the user out on every device. */
  resetPassword(password: string): Promise<void>;
  /** Set when an email link that opened the app had expired or was already used. */
  getLinkError(): string | null;
  /** Called when the session ends or changes outside this tab's own login and logout. */
  onSessionChange(listener: () => void): () => void;
}

export type ProfilePatch = Partial<Pick<User, 'name' | 'currency' | 'timezone' | 'theme'>>;

export interface ProfileApi {
  update(patch: ProfilePatch): Promise<User>;
  changePassword(current: string, next: string): Promise<void>;
}

export interface DateRange {
  from?: DateString;
  to?: DateString;
}

export interface ChecklistsApi {
  /** `null` if this day is not filled. Future dates are rejected. */
  get(date: DateString): Promise<DailyChecklist | null>;
  /** Filled days only, oldest first. */
  list(range?: DateRange): Promise<DailyChecklist[]>;
  /** Creates or replaces the one checklist of this day. */
  save(date: DateString, input: ChecklistInput): Promise<DailyChecklist>;
}

export interface TradePage {
  items: Trade[];
  total: number;
  /** The page returned, which is lower than asked for if that page no longer exists. */
  page: number;
}

export interface TradesApi {
  /** Newest first. */
  list(filters?: TradeFilters): Promise<Trade[]>;
  query(input: { filters: TradeFilters; sort: TradeSort; page: number; pageSize: number }): Promise<TradePage>;
  /** Strategies this user has already used, for filters and suggestions. */
  strategies(): Promise<string[]>;
  get(id: string): Promise<Trade>;
  create(input: TradeInput): Promise<Trade>;
  update(id: string, input: TradeInput): Promise<Trade>;
  remove(id: string): Promise<void>;
}

export interface UserActivity {
  user: User;
  entryCount: number;
  /** Days with a saved checklist. */
  filledDays: number;
}

export interface UserScores {
  user: User;
  today: Score;
  month: Score;
  year: Score;
}

export interface AdminOverview {
  totalUsers: number;
  activeToday: number;
  totalEntries: number;
  inactiveUsers: number;
  recent: UserActivity[];
}

export interface SheetSyncStatus {
  /** False until the Google settings are added on the server. The app works without them. */
  configured: boolean;
  sheetUrl: string | null;
  running: boolean;
  lastSuccessAt: Timestamp | null;
  tradeRows: number;
  checklistRows: number;
  userRows: number;
  lastErrorAt: Timestamp | null;
  lastError: string | null;
}

export interface UserInput {
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  /** Required when creating. Empty keeps the current password when editing. */
  password: string;
}

export interface AdminApi {
  overview(): Promise<AdminOverview>;
  listUsers(): Promise<User[]>;
  createUser(input: UserInput): Promise<User>;
  updateUser(id: string, input: UserInput): Promise<User>;
  setUserStatus(id: string, status: UserStatus): Promise<User>;
  /** Also deletes the user's checklists, trades and screenshots. */
  deleteUser(id: string): Promise<void>;
  activity(): Promise<UserActivity[]>;
  /** Everyone's scores for today, a month (`YYYY-MM`) and that month's year. */
  scores(month: string): Promise<{ rows: UserScores[]; firstDate: DateString | null }>;
  /** One user's answers and reasons, oldest first. */
  userChecklists(id: string): Promise<{ user: User; checklists: DailyChecklist[] }>;
  sheetStatus(): Promise<SheetSyncStatus>;
  /** Replaces the copy in Google Sheets. Nothing is ever read back from the Sheet. */
  syncSheet(): Promise<SheetSyncStatus>;
}

/** Settings kept on the device so they apply before anyone signs in. */
export interface DeviceApi {
  getTheme(): Theme;
  setTheme(theme: Theme): void;
}

export interface Api {
  auth: AuthApi;
  profile: ProfileApi;
  checklists: ChecklistsApi;
  trades: TradesApi;
  admin: AdminApi;
  device: DeviceApi;
}
