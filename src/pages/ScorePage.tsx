import { ListChecks } from 'lucide-react';
import { Link } from 'react-router';
import { ScoreView } from '@/components/score/ScoreView';
import { buttonClass } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/misc';
import { ErrorState, Skeleton } from '@/components/ui/states';
import { useAsync } from '@/hooks/useAsync';
import { api } from '@/services';

export default function ScorePage() {
  const { data, error, reload } = useAsync(() => api.checklists.list(), []);
  return (
    <>
      <PageHeader title="Score" note="1 point for each good answer in your daily checklist">
        <Link to="/checklist" className={buttonClass()}>
          <ListChecks className="size-4" aria-hidden />
          Today’s checklist
        </Link>
      </PageHeader>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data ? (
        <ScoreView checklists={data} canEdit />
      ) : (
        <Skeleton heights={[76, 480]} />
      )}
    </>
  );
}
