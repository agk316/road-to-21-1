-- Run this once in Supabase: SQL Editor → New query → paste → Run.
create table if not exists logs (
  date text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists overrides (
  date text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
-- Only the server (service key) reads and writes. Row level security on, no public policies.
alter table logs enable row level security;
alter table overrides enable row level security;
-- Newer Supabase projects don't give the server role access to new tables by default.
grant select, insert, update, delete on table logs, overrides to service_role;
