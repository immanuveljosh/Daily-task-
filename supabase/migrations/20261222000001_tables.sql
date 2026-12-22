-- 1 of 3: tables, limits and triggers.
-- Run the three files in order in the Supabase SQL Editor.

-- Helper functions live here. The API does not expose this schema.
create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------- profiles

create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  name           text not null check (char_length(btrim(name)) between 1 and 60),
  email          text not null,
  role           text not null default 'user' check (role in ('user', 'admin')),
  is_active      boolean not null default true,
  currency       text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  timezone       text not null default 'Asia/Kolkata' check (char_length(timezone) between 1 and 64),
  theme          text not null default 'light' check (theme in ('light', 'dark')),
  created_at     timestamptz not null default now(),
  last_active_at timestamptz
);

-- Every sign up is a normal user. Only the name is taken from what the browser sent.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, email)
  values (
    new.id,
    coalesce(
      nullif(btrim(left(btrim(new.raw_user_meta_data ->> 'name'), 60)), ''),
      nullif(left(split_part(new.email, '@', 1), 60), ''),
      'User'
    ),
    coalesce(new.email, '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Keep the copy of the email in step with the login email.
create function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

-- Profiles for anyone who signed up before this file was run.
insert into public.profiles (id, name, email)
select id, coalesce(nullif(left(split_part(email, '@', 1), 60), ''), 'User'), coalesce(email, '')
from auth.users
on conflict (id) do nothing;

-- There must always be one active admin. The lock stops two admins removing each other
-- at the same moment.
create function private.protect_last_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin' and old.is_active
     and (tg_op = 'DELETE' or new.role <> 'admin' or not new.is_active) then
    perform pg_advisory_xact_lock(7272741);
    if not exists (
      select 1 from public.profiles where role = 'admin' and is_active and id <> old.id
    ) then
      raise exception 'last_active_admin';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger protect_last_admin
  before update or delete on public.profiles
  for each row execute function private.protect_last_admin();

-- ------------------------------------------------------- daily_checklists

create table public.daily_checklists (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date               date not null,
  followed_sl_target boolean not null,
  overtraded         boolean not null,
  followed_strategy  boolean not null,
  reason1            text check (char_length(reason1) <= 500),
  reason2            text check (char_length(reason2) <= 500),
  reason3            text check (char_length(reason3) <= 500),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  -- One per user per day. This is also the (user_id, date) index.
  unique (user_id, date)
);

create function private.reject_future_checklist()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.date > (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'Choose today or an earlier date.';
  end if;
  return new;
end;
$$;

create trigger reject_future_checklist
  before insert or update on public.daily_checklists
  for each row execute function private.reject_future_checklist();

-- ----------------------------------------------------------------- trades

create table public.trades (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date            date not null,
  time            time not null,
  symbol          text not null check (symbol in ('NIFTY', 'BANK NIFTY', 'SENSEX')),
  side            text not null check (side in ('buy', 'sell')),
  -- The upper limit also keeps out the special value NaN.
  quantity        numeric(20, 8) not null check (quantity > 0 and quantity < 1000000000),
  entry_price     numeric(20, 8) not null check (entry_price > 0 and entry_price < 1000000000),
  stop_loss       numeric(20, 8) check (stop_loss > 0 and stop_loss < 1000000000),
  target          numeric(20, 8) check (target > 0 and target < 1000000000),
  exit_price      numeric(20, 8) check (exit_price > 0 and exit_price < 1000000000),
  fees            numeric(20, 8) not null default 0 check (fees >= 0 and fees < 1000000000),
  strategy        text not null default '' check (char_length(strategy) <= 40),
  emotion         text check (
    emotion in ('Calm', 'Confident', 'Anxious', 'Fearful', 'Greedy', 'FOMO', 'Frustrated', 'Bored')
  ),
  notes           text not null default '' check (char_length(notes) <= 2000),
  -- Path in the private "screenshots" bucket, always inside the owner's folder.
  screenshot_path text check (
    char_length(screenshot_path) <= 200 and split_part(screenshot_path, '/', 1) = user_id::text
  ),
  status          text not null check (status in ('open', 'closed')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check ((status = 'closed') = (exit_price is not null))
);

create index trades_user_id_date_idx on public.trades (user_id, date desc);

-- The database sets both times, whatever the browser sends.
create function private.set_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_at := case when tg_op = 'INSERT' then now() else old.created_at end;
  new.updated_at := now();
  return new;
end;
$$;

create trigger set_timestamps
  before insert or update on public.daily_checklists
  for each row execute function private.set_timestamps();

create trigger set_timestamps
  before insert or update on public.trades
  for each row execute function private.set_timestamps();

-- ------------------------------------------------------ sheet_sync_status

-- One row that remembers the last copy to Google Sheets.
create table public.sheet_sync_status (
  id              smallint primary key default 1 check (id = 1),
  running_since   timestamptz,
  last_success_at timestamptz,
  trade_rows      integer not null default 0,
  checklist_rows  integer not null default 0,
  user_rows       integer not null default 0,
  last_error_at   timestamptz,
  last_error      text
);

insert into public.sheet_sync_status (id) values (1);
