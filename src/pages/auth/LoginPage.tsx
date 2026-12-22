import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import type { z } from 'zod';
import { AuthCard, linkClass } from '@/components/layout/AuthLayout';
import { ResendLink } from '@/components/layout/ResendLink';
import { Button } from '@/components/ui/Button';
import { Field, Input, PasswordInput } from '@/components/ui/Field';
import { FormError } from '@/components/ui/states';
import { useAuth } from '@/context/AuthContext';
import { api, ApiError } from '@/services';
import { loginSchema } from '@/lib/schemas';

const NOTES = {
  logout: undefined,
  expired: 'Your session has ended. Log in again to continue.',
  deactivated: 'This account is deactivated or was deleted. Contact your admin.',
};

export function LoginPage() {
  const { login, endReason } = useAuth();
  const [error, setError] = useState(() => api.auth.getLinkError() ?? undefined);
  /** The email that still has to be verified. */
  const [unverified, setUnverified] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  // The route guard sends the user on once they are signed in.
  const onSubmit = handleSubmit(async ({ email, password }) => {
    setError(undefined);
    setUnverified(undefined);
    try {
      await login(email, password);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'unverified') setUnverified(email);
      setError((e as Error).message);
    }
  });

  return (
    <AuthCard
      title="Log in"
      note={(endReason && NOTES[endReason]) ?? 'Log your trades and track your discipline.'}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormError message={error} />
        {unverified && <ResendLink key={unverified} email={unverified} />}
        <Field label="Email" error={errors.email?.message}>
          {(control) => <Input {...control} type="email" autoComplete="email" {...register('email')} />}
        </Field>
        <Field label="Password" error={errors.password?.message}>
          {(control) => <PasswordInput {...control} autoComplete="current-password" {...register('password')} />}
        </Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Log in
        </Button>
      </form>
      <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
        <Link to="/forgot-password" className={linkClass}>
          Forgot password?
        </Link>
        <Link to="/signup" className={linkClass}>
          Create an account
        </Link>
      </div>
    </AuthCard>
  );
}
