-- 2 of 3: who may do what.

alter table public.profiles          enable row level security;
alter table public.daily_checklists  enable row level security;
alter table public.trades            enable row level security;
alter table public.sheet_sync_status enable row level security;

-- These read the live profile on every request, so switching a user off works at once,
-- even while they still hold a valid login. "security definer" avoids the policies on
-- profiles calling themselves.
create function private.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and is_active);
$$;

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and is_active and role = 'admin'
  );
$$;

revoke all on all functions in schema private from public;
grant usage on schema private to authenticated;
grant execute on function private.is_active_user(), private.is_admin() to authenticated;

-- ------------------------------------------------------------------ grants

-- Start from nothing, then allow only what the app needs. Visitors who are not
-- logged in (anon) get nothing at all.
revoke all on public.profiles, public.daily_checklists, public.trades, public.sheet_sync_status
  from public, anon, authenticated;

grant select on public.profiles to authenticated;
-- Only these columns. Role, is_active and email cannot be changed from the browser.
grant update (name, currency, timezone, theme) on public.profiles to authenticated;

grant select, insert, update, delete on public.daily_checklists, public.trades to authenticated;
grant select on public.sheet_sync_status to authenticated;

-- The server functions on Vercel use this role with the secret key.
grant all on public.profiles, public.daily_checklists, public.trades, public.sheet_sync_status
  to service_role;

-- ---------------------------------------------------------------- policies

create policy "Active users read their own profile" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) and is_active);

create policy "Admins read all profiles" on public.profiles
  for select to authenticated
  using ((select private.is_admin()));

create policy "Active users edit their own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and is_active)
  with check (id = (select auth.uid()));

create policy "Active users manage their own checklists" on public.daily_checklists
  for all to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_user()))
  with check (user_id = (select auth.uid()) and (select private.is_active_user()));

create policy "Admins read all checklists" on public.daily_checklists
  for select to authenticated
  using ((select private.is_admin()));

create policy "Active users manage their own trades" on public.trades
  for all to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_user()))
  with check (user_id = (select auth.uid()) and (select private.is_active_user()));

create policy "Admins read all trades" on public.trades
  for select to authenticated
  using ((select private.is_admin()));

create policy "Admins read the sync status" on public.sheet_sync_status
  for select to authenticated
  using ((select private.is_admin()));

-- --------------------------------------------------------------- functions

-- Records that the signed-in user opened the app.
create function public.touch_last_active()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles set last_active_at = now()
  where id = (select auth.uid()) and is_active;
$$;

revoke all on function public.touch_last_active() from public, anon;
grant execute on function public.touch_last_active() to authenticated;

-- Trades and filled days per user, for the admin pages. Server only.
create function public.user_counts()
returns table (user_id uuid, entry_count bigint, filled_days bigint)
language sql
stable
set search_path = ''
as $$
  select
    p.id,
    (select count(*) from public.trades t where t.user_id = p.id),
    (select count(*) from public.daily_checklists c where c.user_id = p.id)
  from public.profiles p;
$$;

revoke all on function public.user_counts() from public, anon, authenticated;
grant execute on function public.user_counts() to service_role;
