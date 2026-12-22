import { CircleAlert, CircleCheck } from 'lucide-react';
import { Badge } from '@/components/ui/misc';
import { isGoodAnswer, QUESTIONS } from '@/lib/score';
import type { DailyChecklist } from '@/types';

/** A day's answers, with the reasons when they are included. */
export const AnswerList = ({ checklist }: { checklist: DailyChecklist }) => (
  <ul className="divide-y">
    {QUESTIONS.map((q) => {
      const answer = checklist[q.id];
      const good = isGoodAnswer(q, answer);
      const Icon = good ? CircleCheck : CircleAlert;
      const reason = checklist[q.reason];
      return (
        <li key={q.id} className="py-3">
          <div className="flex items-start justify-between gap-4">
            <span>{q.text}</span>
            <Badge tone={good ? 'profit' : 'loss'}>
              <Icon aria-hidden />
              {answer ? 'Yes' : 'No'}
              <span className="sr-only">, {good ? 'good answer' : 'no point'}</span>
            </Badge>
          </div>
          {reason && <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-muted">{reason}</p>}
        </li>
      );
    })}
  </ul>
);
