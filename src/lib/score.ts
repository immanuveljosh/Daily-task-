import type { ChecklistAnswers } from '@/types';

/** The daily checklist. `good` is the answer that earns the point. */
export const QUESTIONS = [
  { id: 'followedSlTarget', reason: 'reason1', text: 'Did I follow my stop loss and target?', good: true },
  { id: 'overtraded', reason: 'reason2', text: 'Did I overtrade today?', good: false },
  { id: 'followedStrategy', reason: 'reason3', text: 'Did I take only trades that followed my strategy?', good: true },
] as const;
export type Question = (typeof QUESTIONS)[number];

export const isGoodAnswer = (question: Question, answer: boolean) => answer === question.good;

export interface Score {
  points: number;
  maxPoints: number;
  filledDays: number;
  /** 0 to 100, or `null` when no day is filled. */
  percent: number | null;
}

/**
 * The one score calculation, for a day, a month or a year: pass the filled checklists of
 * that period. Days without a checklist are not in the list, so they never count as zero.
 */
export function calcScore(filled: readonly ChecklistAnswers[]): Score {
  const points = filled.reduce((sum, day) => sum + QUESTIONS.filter((q) => isGoodAnswer(q, day[q.id])).length, 0);
  const maxPoints = filled.length * QUESTIONS.length;
  return {
    points,
    maxPoints,
    filledDays: filled.length,
    percent: maxPoints ? Math.round((points / maxPoints) * 100) : null,
  };
}

/** Checklists of a year (`2026`) or a month (`2026-12`). */
export const inPeriod = <T extends { date: string }>(checklists: readonly T[], period: string): T[] =>
  checklists.filter((c) => c.date.startsWith(`${period}-`));

export const NOT_FILLED = 'Not filled';
export const formatDays = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

/** `3/3 (100%)` */
export const formatDailyScore = (s: Score) =>
  s.percent === null ? NOT_FILLED : `${s.points}/${s.maxPoints} (${s.percent}%)`;

/** `82% (18 days)` */
export const formatPeriodScore = (s: Score) =>
  s.percent === null ? NOT_FILLED : `${s.percent}% (${formatDays(s.filledDays)})`;
