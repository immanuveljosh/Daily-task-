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
import { PASSWORD_HINT, signupSchema } from '@/lib/schemas';

export function SignupPage() {
  const { signup } = useAuth();
  const [error, setError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof signupSchema>>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', email: '', password: '', confirm: '' },
  });

  const onSubmit = handleSubmit(async ({ name, email, password }) => {
    setError(undefined);
    try {
      if (!(await signup({ name, email, password }))) setSentTo(email);
    } catch (e) {
      setError((e as Error).message);
    }
  });

  if (sentTo) {
    return (
      <AuthCard title="Check your email">
        <p role="status" className="text-sm">
          We sent a link to <strong className="break-words">{sentTo}</strong>. Open it to verify your email and start
          using your account. If you cannot find it, look in your spam folder.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
          <ResendLink email={sentTo} />
          <Link to="/login" className={linkClass}>
            Back to log in
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Create an account">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormError message={error} />
        <Field label="Name" error={errors.name?.message}>
          {(control) => <Input {...control} autoComplete="name" {...register('name')} />}
        </Field>
        <Field label="Email" error={errors.email?.message}>
          {(control) => <Input {...control} type="email" autoComplete="email" {...register('email')} />}
        </Field>
        <Field label="Password" hint={PASSWORD_HINT} error={errors.password?.message}>
          {(control) => <PasswordInput {...control} autoComplete="new-password" {...register('password')} />}
        </Field>
        <Field label="Confirm password" error={errors.confirm?.message}>
          {(control) => <PasswordInput {...control} autoComplete="new-password" {...register('confirm')} />}
        </Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Create account
        </Button>
      </form>
      <p className="mt-5 text-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" className={linkClass}>
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}
