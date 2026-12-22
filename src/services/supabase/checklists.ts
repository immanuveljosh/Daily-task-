import { CHECKLIST_TIMEZONE, isDateString, todayIn } from '@/lib/date';
import { fetchAll } from '@/lib/paging';
import { toChecklist, type ChecklistRow } from '@/lib/rows';
import { ApiError, type ChecklistsApi } from '../contracts';
import { supabase } from './client';
import { asUser } from './session';

function assertDate(date: string) {
  if (!isDateString(date) || date > todayIn(CHECKLIST_TIMEZONE))
    throw new ApiError('invalid', 'Choose today or an earlier date.');
}

/*
 * Every query names the user, although the database already limits users to their own rows.
 * An admin may read all rows, so without this an admin would get everyone's mixed together.
 */
export const checklistsApi: ChecklistsApi = {
  get: (date) =>
    asUser(async (userId) => {
      assertDate(date);
      const { data, error } = await supabase
        .from('daily_checklists')
        .select('*')
        .eq('user_id', userId)
        .eq('date', date)
        .maybeSingle<ChecklistRow>();
      if (error) throw error;
      return data && toChecklist(data);
    }),

  list: (range = {}) =>
    asUser(async (userId) => {
      const rows = await fetchAll<ChecklistRow>((from, to) => {
        let query = supabase.from('daily_checklists').select('*', { count: 'exact' }).eq('user_id', userId);
        if (range.from) query = query.gte('date', range.from);
        if (range.to) query = query.lte('date', range.to);
        return query.order('date').range(from, to);
      });
      return rows.map(toChecklist);
    }),

  save: (date, input) =>
    asUser(async (userId) => {
      assertDate(date);
      const { data, error } = await supabase
        .from('daily_checklists')
        .upsert(
          {
            user_id: userId,
            date,
            followed_sl_target: input.followedSlTarget,
            overtraded: input.overtraded,
            followed_strategy: input.followedStrategy,
            reason1: input.reason1?.trim() || null,
            reason2: input.reason2?.trim() || null,
            reason3: input.reason3?.trim() || null,
          },
          { onConflict: 'user_id,date' },
        )
        .select()
        .single<ChecklistRow>();
      if (error) throw error;
      return toChecklist(data);
    }),
};
