import { ExternalLink, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/misc';
import { ErrorState, FormError, Skeleton } from '@/components/ui/states';
import { useToast } from '@/context/ToastContext';
import { useAsync } from '@/hooks/useAsync';
import { formatTimestamp } from '@/lib/date';
import { api } from '@/services';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Copies everything to Google Sheets. Optional: the rest of the app does not depend on it. */
export function SheetSyncCard({ timezone }: { timezone: string }) {
  const toast = useToast();
  const { data: status, error, reload, setData } = useAsync(() => api.admin.sheetStatus(), []);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string>();

  async function sync() {
    setSyncing(true);
    setSyncError(undefined);
    try {
      setData(await api.admin.syncSheet());
      toast('Google Sheet updated.');
    } catch (e) {
      setSyncError((e as Error).message);
      await reload();
    } finally {
      setSyncing(false);
    }
  }

  // The last failure is stored on the server, so it is still shown after a refresh.
  const lastFailed = status?.lastErrorAt && (!status.lastSuccessAt || status.lastErrorAt > status.lastSuccessAt);

  return (
    <div className="mt-4">
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !status ? (
        <Skeleton heights={[150]} />
      ) : (
        <Card>
          <CardHeader title="Google Sheet copy" note="Copies all trades, checklists and scores. Changes in the Sheet do not change the app." />
          <div className="space-y-4 p-4 sm:p-5">
            {status.configured ? (
              <>
                <p className="text-sm">
                  {status.lastSuccessAt ? (
                    <>
                      Last sync: <strong>{formatTimestamp(status.lastSuccessAt, timezone)}</strong>
                      <span className="block text-muted">
                        {count(status.tradeRows, 'trade', 'trades')},{' '}
                        {count(status.checklistRows, 'checklist', 'checklists')},{' '}
                        {count(status.userRows, 'user', 'users')}
                      </span>
                    </>
                  ) : (
                    'Not synced yet.'
                  )}
                </p>
                <FormError
                  message={
                    syncError ??
                    (lastFailed && !syncing
                      ? `The sync on ${formatTimestamp(status.lastErrorAt!, timezone)} failed. ${status.lastError}`
                      : undefined)
                  }
                />
                <div className="flex flex-wrap gap-3">
                  <Button onClick={sync} loading={syncing}>
                    {!syncing && <RefreshCw className="size-4" aria-hidden />}
                    {syncing ? 'Syncing' : 'Sync to Google Sheet'}
                  </Button>
                  {status.sheetUrl && (
                    <a
                      href={status.sheetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-ink underline-offset-4 hover:underline"
                    >
                      Open the Sheet
                      <ExternalLink className="size-4" aria-hidden />
                    </a>
                  )}
                </div>
              </>
            ) : (
              <p className="text-sm text-muted">
                Google Sheets is not set up. Everything else works without it. To turn it on, follow “Google Sheet” in the
                README.
              </p>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
