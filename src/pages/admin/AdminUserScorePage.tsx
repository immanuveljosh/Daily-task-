import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { ScoreView } from '@/components/score/ScoreView';
import { PageHeader } from '@/components/ui/misc';
import { ErrorState, Skeleton } from '@/components/ui/states';
import { useAsync } from '@/hooks/useAsync';
import { api } from '@/services';

export default function AdminUserScorePage() {
  const { id = '' } = useParams();
  const { data, error, reload } = useAsync(() => api.admin.userChecklists(id), [id]);
  return (
    <>
      <Link
        to="/admin/scores"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden />
        All scores
      </Link>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data ? (
        <>
          <PageHeader title={data.user.name} note={data.user.email} />
          <ScoreView checklists={data.checklists} />
        </>
      ) : (
        <Skeleton heights={[56, 76, 480]} />
      )}
    </>
  );
}
