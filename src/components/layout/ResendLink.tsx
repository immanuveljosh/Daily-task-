import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/states';
import { api } from '@/services';

/** Sends the email verification link again. */
export function ResendLink({ email }: { email: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string>();

  async function send() {
    setError(undefined);
    setState('sending');
    try {
      await api.auth.resendVerification(email);
      setState('sent');
    } catch (e) {
      setError((e as Error).message);
      setState('idle');
    }
  }

  if (state === 'sent') {
    return (
      <p role="status" className="text-sm">
        A new link is on its way.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <FormError message={error} />
      <Button variant="secondary" size="sm" onClick={send} loading={state === 'sending'}>
        Send the link again
      </Button>
    </div>
  );
}
