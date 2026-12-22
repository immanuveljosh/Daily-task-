import { useNavigate, useParams, useSearchParams } from 'react-router';
import { TradeForm } from '@/components/trades/TradeForm';
import { PageHeader } from '@/components/ui/misc';
import { ErrorState, Skeleton } from '@/components/ui/states';
import { useToast } from '@/context/ToastContext';
import { useAsync } from '@/hooks/useAsync';
import { useToday } from '@/hooks/useToday';
import { isDateString } from '@/lib/date';
import { api } from '@/services';
import type { TradeInput } from '@/types';

/** Add and edit share one page. An `:id` in the address means edit. */
export default function TradeFormPage() {
  const { id } = useParams();
  const today = useToday();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const asked = params.get('date');

  const { data, error, reload } = useAsync(async () => {
    const [trade, strategies] = await Promise.all([id ? api.trades.get(id) : undefined, api.trades.strategies()]);
    return { id, trade, strategies };
  }, [id]);
  const ready = data && data.id === id ? data : undefined;

  async function save(input: TradeInput) {
    if (id) {
      await api.trades.update(id, input);
      toast('Changes saved.');
      navigate(`/trades/${id}`, { replace: true });
    } else {
      await api.trades.create(input);
      toast('Entry saved.');
      navigate('/journal');
    }
  }

  return (
    <>
      <PageHeader title={id ? 'Edit entry' : 'Add entry'} />
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !ready ? (
        <Skeleton heights={[220, 260, 180]} />
      ) : (
        <TradeForm
          key={id ?? 'new'}
          trade={ready.trade}
          strategies={ready.strategies}
          initialDate={isDateString(asked) && asked <= today ? asked : undefined}
          onSubmit={save}
          cancelTo={id ? `/trades/${id}` : '/journal'}
        />
      )}
    </>
  );
}
