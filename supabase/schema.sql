-- Road to 21.1 database. Run once in Supabase: SQL Editor → New query → paste → Run.
-- Safe to run again.

-- Training plans. Each person can have many.
create table if not exists plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One log per plan per day.
create table if not exists plan_logs (
  plan_id uuid not null references plans (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (plan_id, date)
);

-- Per-person settings: coach link token and watch (intervals.icu) keys.
create table if not exists user_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  coach_token text not null unique default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  intervals_id text,
  intervals_key text,
  updated_at timestamptz not null default now()
);

-- Each person sees and changes only their own rows.
alter table plans enable row level security;
alter table plan_logs enable row level security;
alter table user_settings enable row level security;

drop policy if exists "own plans" on plans;
create policy "own plans" on plans for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own logs" on plan_logs;
create policy "own logs" on plan_logs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own settings" on user_settings;
create policy "own settings" on user_settings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Newer Supabase projects don't grant table access by default.
grant select, insert, update, delete on table plans, plan_logs, user_settings to authenticated, service_role;
