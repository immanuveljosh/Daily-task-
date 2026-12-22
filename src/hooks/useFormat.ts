import { useMemo } from 'react';
import { useUser } from '@/context/AuthContext';
import { formatMoney, formatSignedMoney } from '@/lib/money';

/** Money formatting in the user's currency. */
export function useFormat() {
  const { currency } = useUser();
  return useMemo(
    () => ({
      currency,
      money: (v: number) => formatMoney(v, currency),
      compactMoney: (v: number) => formatMoney(v, currency, true),
      signed: (v: number) => formatSignedMoney(v, currency),
      compactSigned: (v: number) => formatSignedMoney(v, currency, true),
    }),
    [currency],
  );
}
