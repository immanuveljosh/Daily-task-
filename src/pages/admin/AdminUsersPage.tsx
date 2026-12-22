import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Search, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { Field, Input, PasswordInput, Select } from '@/components/ui/Field';
import { Badge, Card, PageHeader, Switch } from '@/components/ui/misc';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/ui/states';
import { useUser } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useAsync } from '@/hooks/useAsync';
import { createUserSchema, editUserSchema, PASSWORD_HINT } from '@/lib/schemas';
import { api, type UserInput } from '@/services';
import type { User } from '@/types';

export default function AdminUsersPage() {
  const me = useUser();
  const toast = useToast();
  const { data: users, error, reload } = useAsync(() => api.admin.listUsers(), []);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<User | 'new' | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);
  const [switching, setSwitching] = useState<string | null>(null);

  const term = search.trim().toLowerCase();
  const shown = users?.filter((u) => u.name.toLowerCase().includes(term) || u.email.includes(term));

  async function toggleStatus(user: User, active: boolean) {
    setSwitching(user.id);
    try {
      await api.admin.setUserStatus(user.id, active ? 'active' : 'inactive');
      await reload();
      toast(active ? `${user.name} can log in again.` : `${user.name} can no longer log in.`);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setSwitching(null);
    }
  }

  return (
    <>
      <PageHeader title="Users" note={users && `${users.length} in total`}>
        <Button onClick={() => setEditing('new')}>
          <UserPlus className="size-4" aria-hidden />
          Add user
        </Button>
      </PageHeader>

      {error && !users ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !users || !shown ? (
        <Skeleton heights={[44, 280]} />
      ) : (
        <>
          <div className="relative mb-4 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input
              type="search"
              aria-label="Search users"
              placeholder="Search name or email"
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Card className="overflow-hidden">
            {shown.length === 0 ? (
              <EmptyState icon={Search} title={`No users match “${search.trim()}”`} />
            ) : (
              <ul className="divide-y">
                {shown.map((user) => {
                  const self = user.id === me.id;
                  return (
                    <li key={user.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 sm:px-5">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-medium">
                          {user.name}
                          {self && <span className="font-normal text-muted">(you)</span>}
                          <Badge tone={user.role === 'admin' ? 'brand' : 'neutral'}>
                            {user.role === 'admin' ? 'Admin' : 'User'}
                          </Badge>
                          {user.status === 'inactive' && <Badge tone="warn">Deactivated</Badge>}
                        </p>
                        <p className="break-words text-sm text-muted">{user.email}</p>
                      </div>
                      <div className="ml-auto flex items-center">
                        <Switch
                          label={`Active: ${user.name}`}
                          checked={user.status === 'active'}
                          disabled={self || switching !== null}
                          onChange={(active) => toggleStatus(user, active)}
                        />
                        <Button variant="ghost" size="icon" aria-label={`Edit ${user.name}`} title="Edit" onClick={() => setEditing(user)}>
                          <Pencil className="size-4" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${user.name}`}
                          title="Delete"
                          disabled={self}
                          onClick={() => setDeleting(user)}
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </>
      )}

      {editing && (
        <UserDialog
          user={editing === 'new' ? undefined : editing}
          self={editing !== 'new' && editing.id === me.id}
          onClose={() => setEditing(null)}
          onSave={async (input) => {
            if (editing === 'new') await api.admin.createUser(input);
            else await api.admin.updateUser(editing.id, input);
            toast(editing === 'new' ? 'User added.' : 'User saved.');
            setEditing(null);
            await reload();
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          confirmLabel="Delete user"
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await api.admin.deleteUser(deleting.id);
            toast('User deleted.');
            await reload();
          }}
        >
          This also deletes their checklists, trades and screenshots, and cannot be undone. To block access but keep the data,
          deactivate the account instead.
        </ConfirmDialog>
      )}
    </>
  );
}

function UserDialog({
  user,
  self,
  onSave,
  onClose,
}: {
  user?: User;
  self: boolean;
  onSave: (input: UserInput) => Promise<void>;
  onClose: () => void;
}) {
  const [error, setError] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<UserInput>({
    resolver: zodResolver(user ? editUserSchema : createUserSchema),
    defaultValues: {
      name: user?.name ?? '',
      email: user?.email ?? '',
      role: user?.role ?? 'user',
      status: user?.status ?? 'active',
      password: '',
    },
  });

  return (
    <Dialog title={user ? 'Edit user' : 'Add user'} onClose={onClose}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit(async (input) => {
          setError(undefined);
          try {
            await onSave(input);
          } catch (e) {
            setError((e as Error).message);
          }
        })}
      >
        <FormError message={error} />
        <Field label="Name" error={errors.name?.message}>
          {(c) => <Input {...c} autoComplete="off" {...register('name')} />}
        </Field>
        <Field label="Email" error={errors.email?.message}>
          {(c) => <Input {...c} type="email" autoComplete="off" {...register('email')} />}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Role" hint={self ? 'You cannot change your own role.' : undefined}>
            {(c) => (
              <Select {...c} {...register('role')} disabled={self}>
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </Select>
            )}
          </Field>
          <Field label="Status">
            {(c) => (
              <Select {...c} {...register('status')} disabled={self}>
                <option value="active">Active</option>
                <option value="inactive">Deactivated</option>
              </Select>
            )}
          </Field>
        </div>
        <Field
          label={user ? 'New password' : 'Password'}
          optional={Boolean(user)}
          hint={user ? 'Leave empty to keep the current password.' : PASSWORD_HINT}
          error={errors.password?.message}
        >
          {(c) => <PasswordInput {...c} autoComplete="new-password" {...register('password')} />}
        </Field>
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {user ? 'Save user' : 'Add user'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
