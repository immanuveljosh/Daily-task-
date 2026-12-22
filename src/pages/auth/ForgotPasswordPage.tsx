import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import type { z } from 'zod';
import { AuthCard, linkClass } from '@/components/layout/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { FormError } from '@/components/ui/states';
import { forgotSchema } from '@/lib/schemas';
import { api } from '@/services';

export function ForgotPasswordPage() {
  const [error, setError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } });

  const onSubmit = handleSubmit(async ({ email }) => {
    setError(undefined);
    try {
      await api.auth.requestPasswordReset(email);
      setSentTo(email);
    } catch (e) {
      setError((e as Error).message);
    }
  });

  if (sentTo) {
    return (
      <AuthCard title="Check your email">
        <p role="status" className="text-sm">
          If an account exists for <strong className="break-words">{sentTo}</strong>, a reset link is on its way. If
          you cannot find it, look in your spam folder.
        </p>
        <p className="mt-5 text-sm">
          <Link to="/login" className={linkClass}>
            Back to log in
          </Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Reset your password" note="Enter your email and we will send you a reset link.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormError message={error} />
        <Field label="Email" error={errors.email?.message}>
          {(control) => <Input {...control} type="email" autoComplete="email" {...register('email')} />}
        </Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Send reset link
        </Button>
      </form>
      <p className="mt-5 text-sm">
        <Link to="/login" className={linkClass}>
          Back to log in
        </Link>
      </p>
    </AuthCard>
  );
}
