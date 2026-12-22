import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Field, Input, PasswordInput, Select } from '@/components/ui/Field';
import { Card, CardHeader, PageHeader, Segmented } from '@/components/ui/misc';
import { FormError } from '@/components/ui/states';
import { useAuth, useUser } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { CURRENCIES } from '@/lib/money';
import { changePasswordSchema, PASSWORD_HINT, profileSchema } from '@/lib/schemas';
import { api, type ProfilePatch } from '@/services';

/** Browsers may list India under its old name, so add the current one. */
function timezones(current: string): string[] {
  const all = Intl.supportedValuesOf('timeZone').filter((z) => z !== 'Asia/Calcutta');
  return [...new Set([...all, 'Asia/Kolkata', 'UTC', current])].sort();
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="max-w-2xl space-y-4">
        <ProfileCard />
        <PreferencesCard />
        <PasswordCard />
      </div>
    </>
  );
}

function ProfileCard() {
  const user = useUser();
  const { updateProfile } = useAuth();
  const toast = useToast();
  const [error, setError] = useState<string>();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<z.infer<typeof profileSchema>>({ resolver: zodResolver(profileSchema), defaultValues: { name: user.name } });

  const onSubmit = handleSubmit(async ({ name }) => {
    setError(undefined);
    try {
      await updateProfile({ name });
      reset({ name });
      toast('Profile saved.');
    } catch (e) {
      setError((e as Error).message);
    }
  });

  return (
    <Card>
      <CardHeader title="Profile" />
      <form onSubmit={onSubmit} noValidate className="space-y-4 p-4 sm:p-5">
        <FormError message={error} />
        <Field label="Name" error={errors.name?.message}>
          {(c) => <Input {...c} autoComplete="name" {...register('name')} />}
        </Field>
        <Field label="Email" hint="Ask an admin to change your email.">
          {(c) => <Input {...c} type="email" value={user.email} disabled readOnly />}
        </Field>
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          Save profile
        </Button>
      </form>
    </Card>
  );
}

function PreferencesCard() {
  const user = useUser();
  const { updateProfile } = useAuth();
  const toast = useToast();
  const zones = useMemo(() => timezones(user.timezone), [user.timezone]);

  async function save(patch: ProfilePatch) {
    try {
      await updateProfile(patch);
      toast('Preferences saved.');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }

  return (
    <Card>
      <CardHeader title="Preferences" note="Saved as soon as you change them." />
      <div className="space-y-4 p-4 sm:p-5">
        <Field label="Currency" hint="Changes how amounts are shown. Values are not converted.">
          {(c) => (
            <Select {...c} value={user.currency} onChange={(e) => save({ currency: e.target.value })}>
              {CURRENCIES.map(({ code, name }) => (
                <option key={code} value={code}>
                  {code} – {name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Timezone" hint="Used for trade dates and times. Checklist days always follow India time.">
          {(c) => (
            <Select {...c} value={user.timezone} onChange={(e) => save({ timezone: e.target.value })}>
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone.replaceAll('_', ' ')}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div>
          <p className="mb-1.5 text-sm font-medium" aria-hidden>
            Theme
          </p>
          <Segmented
            label="Theme"
            className="max-w-60"
            options={[
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            value={user.theme}
            onChange={(theme) => save({ theme })}
          />
        </div>
      </div>
    </Card>
  );
}

function PasswordCard() {
  const user = useUser();
  const toast = useToast();
  const [error, setError] = useState<string>();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof changePasswordSchema>>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current: '', password: '', confirm: '' },
  });

  const onSubmit = handleSubmit(async ({ current, password }) => {
    setError(undefined);
    try {
      await api.profile.changePassword(current, password);
      reset();
      toast('Password changed.');
    } catch (e) {
      setError((e as Error).message);
    }
  });

  return (
    <Card>
      <CardHeader title="Password" />
      <form onSubmit={onSubmit} noValidate className="space-y-4 p-4 sm:p-5">
        <FormError message={error} />
        {/* Lets password managers match the new password to this account. */}
        <input type="text" autoComplete="username" value={user.email} readOnly hidden />
        <Field label="Current password" error={errors.current?.message}>
          {(c) => <PasswordInput {...c} autoComplete="current-password" {...register('current')} />}
        </Field>
        <Field label="New password" hint={PASSWORD_HINT} error={errors.password?.message}>
          {(c) => <PasswordInput {...c} autoComplete="new-password" {...register('password')} />}
        </Field>
        <Field label="Confirm new password" error={errors.confirm?.message}>
          {(c) => <PasswordInput {...c} autoComplete="new-password" {...register('confirm')} />}
        </Field>
        <Button type="submit" loading={isSubmitting}>
          Change password
        </Button>
      </form>
    </Card>
  );
}
