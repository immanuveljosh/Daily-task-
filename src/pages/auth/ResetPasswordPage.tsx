import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import type { z } from 'zod';
import { AuthCard, linkClass } from '@/components/layout/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Field, PasswordInput } from '@/components/ui/Field';
import { ErrorState, FormError, Skeleton } from '@/components/ui/states';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useAsync } from '@/hooks/useAsync';
import { PASSWORD_HINT, resetSchema } from '@/lib/schemas';
import { api } from '@/services';

export function ResetPasswordPage() {
  const link = useAsync(() => api.auth.canResetPassword(), []);
  if (link.error) return <ErrorState error={link.error} onRetry={link.reload} />;
  if (link.data === undefined) return <Skeleton heights={[320]} />;
  if (link.data) return <NewPasswordForm />;
  return (
    <AuthCard title="This link does not work">
      <p className="text-sm">
        The reset link has expired or was already used. Request a new one and open it from the newest email.
      </p>
      <p className="mt-5 text-sm">
        <Link to="/forgot-password" className={linkClass}>
          Request a new link
        </Link>
      </p>
    </AuthCard>
  );
}

function NewPasswordForm() {
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [error, setError] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '', confirm: '' },
  });

  const onSubmit = handleSubmit(async ({ password }) => {
    setError(undefined);
    try {
      await resetPassword(password);
      toast('Password changed. Log in with your new password.');
      navigate('/login', { replace: true });
    } catch (e) {
      setError((e as Error).message);
    }
  });

  return (
    <AuthCard title="Choose a new password">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormError message={error} />
        <Field label="New password" hint={PASSWORD_HINT} error={errors.password?.message}>
          {(control) => <PasswordInput {...control} autoComplete="new-password" {...register('password')} />}
        </Field>
        <Field label="Confirm new password" error={errors.confirm?.message}>
          {(control) => <PasswordInput {...control} autoComplete="new-password" {...register('confirm')} />}
        </Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Change password
        </Button>
      </form>
    </AuthCard>
  );
}
