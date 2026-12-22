import { zodResolver } from '@hookform/resolvers/zod';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useId, useMemo, useState, type ChangeEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';
import { Button, buttonClass } from '@/components/ui/Button';
import { Field, FieldError, Input, Select, Textarea } from '@/components/ui/Field';
import { Card, CardHeader, Segmented } from '@/components/ui/misc';
import { FormError } from '@/components/ui/states';
import { useUser } from '@/context/AuthContext';
import { useToday } from '@/hooks/useToday';
import { nowIn } from '@/lib/date';
import { readScreenshot } from '@/lib/image';
import { parseNumber, tradeSchema, type TradeFormInput, type TradeFormOutput } from '@/lib/schemas';
import { STRATEGY_SUGGESTIONS } from '@/lib/trade';
import { EMOTIONS, SYMBOLS, type Trade, type TradeInput } from '@/types';
import { TradeSummary } from './TradeSummary';

const text = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n));
const positive = (v: string) => {
  const n = v.trim() === '' ? NaN : parseNumber(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

interface Props {
  /** Present when editing. */
  trade?: Trade;
  strategies: string[];
  initialDate?: string;
  onSubmit: (input: TradeInput) => Promise<void>;
  cancelTo: string;
}

export function TradeForm({ trade, strategies, initialDate, onSubmit, cancelTo }: Props) {
  const { timezone } = useUser();
  const today = useToday();
  const listId = useId();

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TradeFormInput, unknown, TradeFormOutput>({
    resolver: useMemo(() => zodResolver(tradeSchema(today)), [today]),
    defaultValues: {
      date: trade?.date ?? initialDate ?? today,
      time: trade?.time ?? nowIn(timezone).time,
      symbol: trade?.symbol ?? '',
      side: trade?.side ?? 'buy',
      quantity: text(trade?.quantity),
      entryPrice: text(trade?.entryPrice),
      stopLoss: text(trade?.stopLoss),
      target: text(trade?.target),
      exitPrice: text(trade?.exitPrice),
      fees: text(trade?.fees),
      strategy: trade?.strategy ?? '',
      emotion: trade?.emotion ?? '',
      notes: trade?.notes ?? '',
      status: trade?.status ?? 'closed',
    },
  });
  const values = useWatch({ control }) as TradeFormInput;

  const [screenshot, setScreenshot] = useState(trade?.screenshot ?? null);
  const [imageError, setImageError] = useState<string>();
  const [imageBusy, setImageBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string>();

  const submit = handleSubmit(async (v) => {
    setSubmitError(undefined);
    try {
      await onSubmit({
        ...v,
        emotion: v.emotion || null,
        exitPrice: v.status === 'closed' ? v.exitPrice : null,
        screenshot,
      });
    } catch (e) {
      setSubmitError((e as Error).message);
    }
  });

  async function onPickImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImageError(undefined);
    setImageBusy(true);
    try {
      setScreenshot(await readScreenshot(file));
    } catch (err) {
      setImageError((err as Error).message);
    } finally {
      setImageBusy(false);
    }
  }

  const closed = values.status === 'closed';
  const grid = 'grid grid-cols-2 gap-x-4 gap-y-5 p-4 sm:p-5';
  const number = { type: 'text', inputMode: 'decimal', autoComplete: 'off' } as const;

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="space-y-4">
        <Card>
          <CardHeader title="Trade" />
          <div className={grid}>
            <Segmented
              label="Side"
              className="col-span-2 sm:col-span-1"
              options={[
                { value: 'buy', label: 'Buy' },
                { value: 'sell', label: 'Sell' },
              ]}
              value={values.side}
              onChange={(v) => setValue('side', v)}
            />
            <Segmented
              label="Status"
              className="col-span-2 sm:col-span-1"
              options={[
                { value: 'closed', label: 'Closed' },
                { value: 'open', label: 'Open' },
              ]}
              value={values.status}
              onChange={(v) => setValue('status', v)}
            />
            <Field label="Symbol" error={errors.symbol?.message} className="col-span-2">
              {(c) => (
                <Select {...c} {...register('symbol')}>
                  <option value="" disabled>
                    Choose a symbol
                  </option>
                  {SYMBOLS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Date" error={errors.date?.message}>
              {(c) => <Input {...c} type="date" max={today} {...register('date')} />}
            </Field>
            <Field label="Time" error={errors.time?.message}>
              {(c) => <Input {...c} type="time" {...register('time')} />}
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Prices" />
          <div className={grid}>
            <Field label="Quantity" error={errors.quantity?.message} hint="Total units, not lots">
              {(c) => <Input {...c} {...number} {...register('quantity')} />}
            </Field>
            <Field label="Entry price" error={errors.entryPrice?.message}>
              {(c) => <Input {...c} {...number} {...register('entryPrice')} />}
            </Field>
            <Field label="Stop loss" optional error={errors.stopLoss?.message}>
              {(c) => <Input {...c} {...number} {...register('stopLoss')} />}
            </Field>
            <Field label="Target" optional error={errors.target?.message}>
              {(c) => <Input {...c} {...number} {...register('target')} />}
            </Field>
            {closed && (
              <Field label="Exit price" error={errors.exitPrice?.message}>
                {(c) => <Input {...c} {...number} {...register('exitPrice')} />}
              </Field>
            )}
            <Field label="Fees" optional error={errors.fees?.message}>
              {(c) => <Input {...c} {...number} {...register('fees')} />}
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Context" />
          <div className={grid}>
            <Field label="Strategy" optional error={errors.strategy?.message} className="col-span-2 sm:col-span-1">
              {(c) => (
                <>
                  <Input {...c} list={listId} autoComplete="off" {...register('strategy')} />
                  <datalist id={listId}>
                    {[...new Set([...strategies, ...STRATEGY_SUGGESTIONS])].map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </>
              )}
            </Field>
            <Field label="Emotion" optional className="col-span-2 sm:col-span-1">
              {(c) => (
                <Select {...c} {...register('emotion')}>
                  <option value="">Not set</option>
                  {EMOTIONS.map((e) => (
                    <option key={e}>{e}</option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Notes" optional error={errors.notes?.message} className="col-span-2">
              {(c) => <Textarea {...c} rows={4} {...register('notes')} />}
            </Field>
            <div className="col-span-2">
              <p className="mb-1.5 text-sm font-medium">
                Screenshot <span className="font-normal text-muted">(optional)</span>
              </p>
              {screenshot && (
                <img src={screenshot} alt="Trade screenshot" className="mb-3 max-h-72 rounded-lg border object-contain" />
              )}
              <div className="flex flex-wrap gap-2">
                <label
                  className={buttonClass(
                    'secondary',
                    'md',
                    'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-ink',
                  )}
                >
                  <ImagePlus className="size-4" aria-hidden />
                  {imageBusy ? 'Reading image' : screenshot ? 'Replace image' : 'Add image'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    disabled={imageBusy}
                    onChange={onPickImage}
                  />
                </label>
                {screenshot && (
                  <Button variant="ghost" onClick={() => setScreenshot(null)}>
                    <Trash2 className="size-4" aria-hidden />
                    Remove
                  </Button>
                )}
              </div>
              <FieldError message={imageError} />
            </div>
          </div>
        </Card>
      </div>

      <div className="space-y-4 lg:sticky lg:top-8">
        <TradeSummary
          side={values.side}
          status={values.status}
          quantity={positive(values.quantity)}
          entryPrice={positive(values.entryPrice)}
          stopLoss={positive(values.stopLoss)}
          target={positive(values.target)}
          exitPrice={positive(values.exitPrice)}
          fees={positive(values.fees) ?? 0}
        />
        <FormError message={submitError} />
        <div className="flex gap-3">
          <Link to={cancelTo} className={buttonClass('secondary', 'md', 'flex-1')}>
            Cancel
          </Link>
          <Button type="submit" className="flex-1" loading={isSubmitting} disabled={imageBusy}>
            {trade ? 'Save changes' : 'Save entry'}
          </Button>
        </div>
      </div>
    </form>
  );
}
