import { z } from 'zod';
import { EMOTIONS, SYMBOLS } from '@/types';
import { isDateString } from './date';

/** Accepts thousands separators, so 1,42,000 and 142,000 both work. */
export const parseNumber = (value: string) => Number(value.replaceAll(',', ''));

export const PASSWORD_HINT = 'At least 8 characters, with a letter and a number.';

const email = z
  .string()
  .trim()
  .min(1, 'Enter your email address.')
  .pipe(z.email('Enter a valid email address, like name@example.com.'));

const newPassword = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .regex(/[A-Za-z]/, 'Include at least one letter.')
  .regex(/\d/, 'Include at least one number.');

const name = z.string().trim().min(2, 'Enter a name with at least 2 characters.').max(60, 'Use 60 characters or fewer.');

const passwordsMatch = {
  message: 'The passwords do not match.',
  path: ['confirm'],
};

export const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password.') });

export const signupSchema = z
  .object({ name, email, password: newPassword, confirm: z.string().min(1, 'Enter the password again.') })
  .refine((v) => v.password === v.confirm, passwordsMatch);

export const forgotSchema = z.object({ email });

export const resetSchema = z
  .object({ password: newPassword, confirm: z.string().min(1, 'Enter the password again.') })
  .refine((v) => v.password === v.confirm, passwordsMatch);

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, 'Enter your current password.'),
    password: newPassword,
    confirm: z.string().min(1, 'Enter the new password again.'),
  })
  .refine((v) => v.password === v.confirm, passwordsMatch);

export const profileSchema = z.object({ name });

const userBase = { name, email, role: z.enum(['user', 'admin']), status: z.enum(['active', 'inactive']) };
export const createUserSchema = z.object({ ...userBase, password: newPassword });
/** When editing, an empty password means "keep the current one". */
export const editUserSchema = z.object({ ...userBase, password: z.union([z.literal(''), newPassword]) });

/** The database keeps 8 decimals and refuses anything from this size up. */
const SMALLEST = 1e-8;
const TOO_LARGE = 1e9;

function numberProblem(n: number): string | null {
  if (!Number.isFinite(n) || n < SMALLEST) return 'Enter a number above 0.';
  return n >= TOO_LARGE ? 'Enter a number below 1,000,000,000.' : null;
}

/** A text input holding a number. Empty becomes `null`. */
const optionalPrice = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (v === '') return null;
    const n = parseNumber(v);
    const message = numberProblem(n);
    if (message) {
      ctx.addIssue({ code: 'custom', message });
      return z.NEVER;
    }
    return n;
  });

const requiredPrice = (missing: string) =>
  z
    .string()
    .trim()
    .min(1, missing)
    .transform((v, ctx) => {
      const n = parseNumber(v);
      const message = numberProblem(n);
      if (message) {
        ctx.addIssue({ code: 'custom', message });
        return z.NEVER;
      }
      return n;
    });

export const tradeSchema = (today: string) =>
  z
    .object({
      date: z
        .string()
        .refine(isDateString, 'Enter a valid date.')
        .refine((d) => d <= today, 'The date cannot be in the future.'),
      time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Enter a valid time.'),
      // The form starts with no symbol chosen, so '' is a valid input but not a valid result.
      symbol: z.union([z.literal(''), z.enum(SYMBOLS)]).transform((s, ctx) => {
        if (s !== '') return s;
        ctx.addIssue({ code: 'custom', message: 'Choose a symbol.' });
        return z.NEVER;
      }),
      side: z.enum(['buy', 'sell']),
      quantity: requiredPrice('Enter the quantity.'),
      entryPrice: requiredPrice('Enter the entry price.'),
      stopLoss: optionalPrice,
      target: optionalPrice,
      exitPrice: optionalPrice,
      fees: z
        .string()
        .trim()
        .transform((v, ctx) => {
          const n = v === '' ? 0 : parseNumber(v);
          if (!Number.isFinite(n) || n < 0 || n >= TOO_LARGE) {
            ctx.addIssue({ code: 'custom', message: 'Enter 0 or more, below 1,000,000,000.' });
            return z.NEVER;
          }
          return n;
        }),
      strategy: z.string().trim().max(40, 'Use 40 characters or fewer.'),
      emotion: z.union([z.literal(''), z.enum(EMOTIONS)]),
      notes: z.string().trim().max(2000, 'Use 2,000 characters or fewer.'),
      status: z.enum(['open', 'closed']),
    })
    .superRefine((t, ctx) => {
      const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
      const buy = t.side === 'buy';
      if (t.stopLoss !== null && (buy ? t.stopLoss >= t.entryPrice : t.stopLoss <= t.entryPrice))
        issue('stopLoss', buy ? 'For a buy, set this below the entry price.' : 'For a sell, set this above the entry price.');
      if (t.target !== null && (buy ? t.target <= t.entryPrice : t.target >= t.entryPrice))
        issue('target', buy ? 'For a buy, set this above the entry price.' : 'For a sell, set this below the entry price.');
      if (t.status === 'closed' && t.exitPrice === null) issue('exitPrice', 'Enter the exit price, or set the status to Open.');
    });

export type TradeFormInput = z.input<ReturnType<typeof tradeSchema>>;
export type TradeFormOutput = z.output<ReturnType<typeof tradeSchema>>;
