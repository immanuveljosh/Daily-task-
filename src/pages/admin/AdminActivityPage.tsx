import { ActivityTable } from '@/components/ui/ActivityTable';
import { Card, PageHeader } from '@/components/ui/misc';
import { ErrorState, Skeleton } from '@/components/ui/states';
import { useUser } from '@/context/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { api } from '@/services';

export default function AdminActivityPage() {
  const { timezone } = useUser();
  const { data, error, reload } = useAsync(() => api.admin.activity(), []);
  return (
    <>
      <PageHeader title="User activity" note="Most recently active first." />
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <Skeleton heights={[320]} />
      ) : (
        <Card className="overflow-hidden">
          <ActivityTable rows={data} timezone={timezone} />
        </Card>
      )}
    </>
  );
}
