import { Link } from 'react-router';
import { SheetSyncCard } from '@/components/admin/SheetSyncCard';
import { ActivityTable } from '@/components/ui/ActivityTable';
import { buttonClass } from '@/components/ui/Button';
import { Card, CardHeader, PageHeader } from '@/components/ui/misc';
import { StatCard } from '@/components/ui/StatCard';
import { ErrorState, Skeleton } from '@/components/ui/states';
import { useUser } from '@/context/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { api } from '@/services';

export default function AdminOverviewPage() {
  const { timezone } = useUser();
  const { data, error, reload } = useAsync(() => api.admin.overview(), []);
  return (
    <>
      <PageHeader title="Overview" />
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <Skeleton heights={[110, 280]} />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            <StatCard label="Total users" value={data.totalUsers} note={`${data.inactiveUsers} deactivated`} />
            <StatCard label="Active today" value={data.activeToday} note="Opened the app today" />
            <StatCard
              className="col-span-2 lg:col-span-1"
              label="Total entries"
              value={data.totalEntries}
              note="Trades across all users"
            />
          </div>
          <Card className="overflow-hidden">
            <CardHeader
              title="Recently active"
              action={
                <Link to="/admin/activity" className={buttonClass('ghost', 'sm', '-mr-2 -mt-1')}>
                  View all
                </Link>
              }
            />
            <ActivityTable rows={data.recent} timezone={timezone} />
          </Card>
        </div>
      )}
      <SheetSyncCard timezone={timezone} />
    </>
  );
}
