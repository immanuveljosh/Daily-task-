import { useEffect, useState } from 'react';
import { useUser } from '@/context/AuthContext';
import { todayIn } from '@/lib/date';

/** Today in the user's timezone, or in `zone` if given. Updates by itself when the day changes. */
export function useToday(zone?: string): string {
  const user = useUser();
  const timezone = zone ?? user.timezone;
  const [today, setToday] = useState(() => todayIn(timezone));

  useEffect(() => {
    const update = () => setToday(todayIn(timezone));
    update();
    const timer = setInterval(update, 30_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [timezone]);

  return today;
}
